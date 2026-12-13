import os
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    MetaData,
    Table,
    Column,
    String,
    Integer,
    Float,
    Boolean,
    JSON,
    ForeignKey,
    UniqueConstraint,
    Index,
    Text,
    create_engine,
    event,
)
from sqlalchemy.orm import Session

metadata = MetaData()


def uid():
    return uuid.uuid4().hex


def now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def ident():
    return Column("id", String(64), primary_key=True, default=uid)


def field(name, kind=String(160), **kw):
    return Column(name, kind, **kw)


def ref(name, target, nullable=False, action="CASCADE"):
    return Column(
        name,
        String(64),
        ForeignKey(target + ".id", ondelete=action),
        index=True,
        nullable=nullable,
    )


def created():
    return field("created", String(40), default=now, nullable=False)


def table(name, *cols):
    return Table(name, metadata, ident(), *cols)


users = table(
    "users",
    field("username", unique=True, nullable=False),
    field("email", unique=True, nullable=False),
    field("password_hash", nullable=False),
    field("verified", Boolean, default=False),
    field("role", default="member"),
    field("demo", Boolean, default=False),
    created(),
)
profiles = table(
    "user_profiles",
    ref("user_id", "users"),
    field("bio", Text, default=""),
    UniqueConstraint("user_id"),
)
sessions = table(
    "user_sessions",
    ref("user_id", "users"),
    field("digest", unique=True),
    field("expires", Float),
    field("kind", default="browser"),
)
challenges = table(
    "auth_challenges",
    ref("user_id", "users"),
    field("digest", unique=True),
    field("kind"),
    field("expires", Float),
)
sources = table(
    "data_sources",
    field("name"),
    field("url", Text),
    field("retrieved"),
    field("status"),
)
components = table(
    "hardware_components",
    field("name"),
    field("kind", index=True),
    field("vendor"),
    field("aliases", JSON, default=list),
    ref("source_id", "data_sources", True),
    field("verified", Boolean, default=False),
    UniqueConstraint("kind", "name"),
)
systems = table(
    "operating_systems",
    field("name"),
    field("build"),
    UniqueConstraint("name", "build"),
)
drivers = table(
    "driver_versions",
    field("vendor"),
    field("version"),
    UniqueConstraint("vendor", "version"),
)
firmware = table("firmware_versions", field("name"), field("version"))
updates = table("software_updates", field("name"), field("version"))
devices = table(
    "devices", ref("user_id", "users"), field("name"), field("category"), created()
)
configs = table(
    "device_configurations",
    ref("device_id", "devices"),
    field("fields", JSON),
    created(),
)
device_components = table(
    "device_components",
    ref("configuration_id", "device_configurations"),
    ref("component_id", "hardware_components"),
    field("role"),
)
snapshots = table(
    "configuration_snapshots",
    ref("user_id", "users"),
    field("config_key", index=True),
    field("fields", JSON),
    field("provenance", JSON),
    created(),
)
definitions = table(
    "benchmark_definitions",
    field("name", unique=True),
    field("category"),
    field("unit"),
)
versions = table(
    "benchmark_versions",
    ref("definition_id", "benchmark_definitions"),
    field("workload"),
    field("scoring"),
    field("parameters", JSON),
)
tickets = table(
    "benchmark_sessions",
    ref("user_id", "users"),
    field("expires", Float),
    field("used", Boolean, default=False),
)
runs = table(
    "benchmark_runs",
    ref("user_id", "users"),
    ref("snapshot_id", "configuration_snapshots"),
    ref("version_id", "benchmark_versions"),
    field("visibility", default="private", nullable=False),
    field("demo", Boolean, default=False, nullable=False),
    field("environment", JSON),
    field("idempotency"),
    field("payload_hash"),
    created(),
    UniqueConstraint("user_id", "idempotency"),
)
measurements = table(
    "benchmark_measurements",
    ref("run_id", "benchmark_runs"),
    field("passes", JSON),
    field("unit"),
)
scores = table(
    "benchmark_scores",
    ref("run_id", "benchmark_runs"),
    field("score", Float, nullable=False),
    UniqueConstraint("run_id"),
)
integrity = table(
    "integrity_assessments",
    ref("run_id", "benchmark_runs"),
    field("variation", Float),
    field("status"),
    field("eligible", Boolean),
    UniqueConstraint("run_id"),
)
entries = table(
    "leaderboard_entries",
    ref("run_id", "benchmark_runs"),
    field("board"),
    field("rank", Integer),
)
consents = table(
    "consent_records",
    ref("user_id", "users"),
    field("stage"),
    field("granted", Boolean),
    field("revision", default="1"),
    created(),
)
preferences = table(
    "privacy_preferences",
    ref("user_id", "users"),
    field("options", JSON),
    UniqueConstraint("user_id"),
)
images = table(
    "profile_images",
    ref("user_id", "users"),
    field("object_key"),
    UniqueConstraint("user_id"),
)
followers = table(
    "followers",
    ref("user_id", "users"),
    ref("target_id", "users"),
    UniqueConstraint("user_id", "target_id"),
)
blocks = table(
    "blocks",
    ref("user_id", "users"),
    ref("target_id", "users"),
    UniqueConstraint("user_id", "target_id"),
)
comments = table(
    "comments",
    ref("user_id", "users"),
    ref("run_id", "benchmark_runs", True),
    field("body", Text),
    field("title"),
    field("hidden", Boolean, default=False),
    created(),
)
likes = table(
    "likes",
    ref("user_id", "users"),
    ref("run_id", "benchmark_runs"),
    UniqueConstraint("user_id", "run_id"),
)
bookmarks = table(
    "bookmarks",
    ref("user_id", "users"),
    ref("run_id", "benchmark_runs"),
    UniqueConstraint("user_id", "run_id"),
)
notifications = table(
    "notifications",
    ref("user_id", "users"),
    field("message", Text),
    field("is_read", Boolean, default=False),
    created(),
)
reports = table(
    "reports",
    ref("user_id", "users"),
    ref("comment_id", "comments"),
    field("reason"),
    field("status", default="open"),
    created(),
)
moderation = table(
    "moderation_actions",
    ref("user_id", "users"),
    field("action"),
    field("target"),
    created(),
)
analysis = table(
    "ai_analysis_reports",
    ref("user_id", "users"),
    field("evidence", JSON),
    field("report", JSON),
    created(),
)
advisories = table(
    "update_advisories",
    ref("source_id", "data_sources", True),
    field("title"),
    field("analysis", JSON),
    created(),
)
audit = table("audit_logs", ref("user_id", "users", True), field("action"), created())
Index(
    "ix_public_runs", runs.c.demo, runs.c.visibility, runs.c.version_id, runs.c.created
)
engine = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///./superbench.db"), pool_pre_ping=True
)
if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def sqlite_fk(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


def session():
    with Session(engine) as db:
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
