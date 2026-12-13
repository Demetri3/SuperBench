import os, tempfile
from pathlib import Path
import pytest
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient

ROOT = tempfile.TemporaryDirectory()
test_url = os.environ.get("TEST_PG_DATABASE_URL")
if test_url and not test_url.endswith("/superbench_test"):
    raise RuntimeError("Use a dedicated database named superbench_test")
os.environ["DATABASE_URL"] = test_url or "sqlite:///" + ROOT.name + "/test.db"
os.environ["DEV_MAILBOX"] = ROOT.name + "/mail"
os.environ["IMAGE_DIR"] = ROOT.name + "/images"
os.environ["APP_ENV"] = "development"
from backend import db as d
from backend.main import app, limiters
from backend.seed import seed


@pytest.fixture(autouse=True)
def database():
    d.metadata.drop_all(d.engine)
    d.metadata.create_all(d.engine)
    limiters.clear()
    with Session(d.engine) as db:
        seed(db)
        db.commit()


@pytest.fixture
def client():
    return TestClient(app, headers={"X-SuperBench-Client": "1"})


def create_user(client, name="researcher", verified=True):
    r = client.post(
        "/api/v1/auth/register",
        json={
            "username": name,
            "email": name + "@example.com",
            "password": "A-test-passphrase-42",
        },
    )
    assert r.status_code == 201, r.text
    if verified:
        with Session(d.engine) as db:
            db.execute(
                d.users.update()
                .where(d.users.c.username == name.lower())
                .values(verified=True)
            )
            db.commit()
    return client.get("/api/v1/me").json()["id"]


def submission(client, passes=None, version="cpu-int-v1"):
    session = client.post("/api/v1/benchmark-sessions").json()["id"]
    return {
        "session_id": session,
        "version_id": version,
        "configuration": {
            "fields": {
                "category": "Desktop PC",
                "cpu": "AMD Ryzen 7 7800X3D",
                "ram": "32 GB",
            },
            "provenance": {"ram": "Estimated"},
        },
        "passes": passes or [99, 100, 101],
        "environment": {"client": "Synthetic test", "duration_ms": 300},
        "execution_consent": True,
        "upload_consent": True,
    }


def upload(client, payload):
    return client.post(
        "/api/v1/runs", json=payload, headers={"Idempotency-Key": payload["session_id"]}
    )
