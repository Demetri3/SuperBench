import io, json, subprocess, sys, os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from sqlalchemy import select, inspect
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient
from backend import db as d
from backend.main import app
from backend.contracts import summarize, Configuration
from backend.seed import seed
from conftest import create_user, submission, upload

P = "/api/v1"


def test_schema_and_anonymous_home(client):
    assert client.get(P + "/overview").json()["metrics"] == [0, 0, 0, 0]
    assert client.get(P + "/me").json() is None
    assert "/api/v1/runs" in client.get(P + "/openapi.json").json()["paths"]
    assert client.get(P + "/devices").status_code == 401


def test_names_and_recovery(client):
    create_user(client, "Researcher", False)
    assert not client.get(P + "/auth/availability?name=RESEARCHER").json()["available"]
    duplicate = client.post(
        P + "/auth/register",
        json={
            "username": "RESEARCHER",
            "email": "duplicate@example.com",
            "password": "new-password-42",
        },
    )
    assert duplicate.status_code == 409
    assert not client.get(P + "/auth/availability?name=admin").json()["available"]
    import email

    mailbox = Path(os.environ["DEV_MAILBOX"])
    token = (
        email.message_from_bytes(
            max(mailbox.glob("*.eml"), key=lambda p: p.stat().st_mtime_ns).read_bytes()
        )
        .get_payload()
        .strip()
        .splitlines()[-1]
    )
    assert client.post(P + "/auth/verify", json={"token": token}).status_code == 200
    assert client.post(P + "/auth/verify", json={"token": token}).status_code == 400
    assert (
        client.post(
            P + "/auth/recover", json={"email": "researcher@example.com"}
        ).status_code
        == 200
    )
    token = (
        email.message_from_bytes(
            max(mailbox.glob("*.eml"), key=lambda p: p.stat().st_mtime_ns).read_bytes()
        )
        .get_payload()
        .strip()
        .splitlines()[-1]
    )
    assert (
        client.post(
            P + "/auth/reset",
            json={"token": token, "password": "replacement-passphrase"},
        ).status_code
        == 200
    )
    assert client.get(P + "/me").json() is None
    assert (
        client.post(
            P + "/auth/login",
            json={"username": "Researcher", "password": "replacement-passphrase"},
        ).status_code
        == 200
    )


def test_consent_and_access(client):
    create_user(client)
    p = submission(client)
    assert upload(client, {**p, "upload_consent": False}).status_code == 422
    assert (
        upload(
            client, {**p, "configuration": {"fields": {"hostname": "synthetic"}}}
        ).status_code
        == 422
    )
    first = upload(client, p)
    assert first.status_code == 201
    rid = first.json()["id"]
    assert first.json()["visibility"] == "private"
    assert upload(client, p).json()["id"] == rid
    assert upload(client, {**p, "passes": [1, 2, 3]}).status_code == 409
    assert (
        client.post(
            P + "/runs", json=p, headers={"Idempotency-Key": "another-key"}
        ).status_code
        == 409
    )
    assert client.get(P + "/leaderboards").json() == []
    assert client.get(P + "/profiles/researcher").json()["runs"] == []
    other = TestClient(app, headers={"X-SuperBench-Client": "1"})
    create_user(other, "another")
    assert other.get(P + "/runs/" + rid).status_code == 404
    assert other.delete(P + "/runs/" + rid).status_code == 404
    assert (
        other.put(
            P + "/runs/" + rid + "/visibility",
            json={"visibility": "public", "publish_consent": True},
        ).status_code
        == 404
    )
    assert (
        client.put(
            P + "/runs/" + rid + "/visibility", json={"visibility": "public"}
        ).status_code
        == 403
    )
    assert (
        client.put(
            P + "/runs/" + rid + "/visibility",
            json={"visibility": "unlisted", "publish_consent": True},
        ).status_code
        == 200
    )
    assert other.get(P + "/runs/" + rid).status_code == 200
    assert client.get(P + "/discover").json()["total"] == 0
    assert client.get(P + "/runs/" + rid).json()["provenance"]["ram"] == "Estimated"


def test_rankings_and_matching(client):
    create_user(client)
    for v, p in [
        ("cpu-int-v1", [3, 3, 3]),
        ("cpu-int-v1", [6, 6, 6]),
        ("cpu-float-v1", [999, 999, 999]),
        ("cpu-int-v1", [1, 150, 900]),
    ]:
        rid = upload(client, submission(client, p, v)).json()["id"]
        client.put(
            P + "/runs/" + rid + "/visibility",
            json={"visibility": "public", "publish_consent": True},
        )
    other = TestClient(app, headers={"X-SuperBench-Client": "1"})
    create_user(other, "second")
    rid = upload(other, submission(other, [4, 4, 4])).json()["id"]
    other.put(
        P + "/runs/" + rid + "/visibility",
        json={"visibility": "public", "publish_consent": True},
    )
    board = client.get(P + "/leaderboards").json()
    assert [(r["rank"], r["score"]) for r in board] == [(1, 6), (2, 4)]
    assert (
        client.get(P + "/leaderboards", params={"version": "cpu-float-v1"}).json()[0][
            "score"
        ]
        == 999
    )
    assert (
        client.get(
            P + "/discover",
            params={"filters": json.dumps({"gpu": "Unknown"}), "mode": "exact"},
        ).json()["total"]
        == 0
    )
    match = client.get(
        P + "/discover",
        params={
            "filters": json.dumps({"cpu": "AMD Ryzen 7 7800X3D", "gpu": "Unavailable"}),
            "mode": "similar",
        },
    ).json()["items"][0]
    assert match["similarity"] == 50 and match["matches"] == ["cpu"]


def test_snapshot_and_account_deletion(client):
    create_user(client)
    p = submission(client)
    rid = upload(client, p).json()["id"]
    payload = {"name": "Test desktop", **p["configuration"]}
    assert client.post(P + "/devices", json=payload).status_code == 422
    did = client.post(P + "/devices?upload_consent=true", json=payload).json()["id"]
    assert client.delete(P + "/devices/" + did).status_code == 200
    assert (
        client.get(P + "/runs/" + rid).json()["fields"]["cpu"]
        == p["configuration"]["fields"]["cpu"]
    )
    export = client.get(P + "/privacy/export").json()
    assert len(export["runs"]) == 1
    assert "password_hash" not in json.dumps(export)
    assert client.delete(P + "/account").status_code == 200
    assert (
        client.get(P + "/me").json() is None
        and client.get(P + "/runs/" + rid).status_code == 404
    )
    with Session(d.engine) as db:
        for table in [
            d.users,
            d.snapshots,
            d.runs,
            d.measurements,
            d.consents,
            d.sessions,
        ]:
            assert not db.scalar(select(table.c.id).limit(1))


def test_pairing_and_photo_handling(client):
    create_user(client)
    code = client.post(P + "/link/code").json()["code"]
    token = client.post(P + "/link/redeem", json={"token": code}).json()["access_token"]
    assert client.post(P + "/link/redeem", json={"token": code}).status_code == 400
    native = TestClient(
        app, headers={"X-SuperBench-Client": "1", "Authorization": "Bearer " + token}
    )
    assert native.get(P + "/me").json()["username"] == "researcher"
    assert (
        client.post(
            P + "/profile/image",
            files={"file": ("image.png", b"not an image", "image/png")},
        ).status_code
        == 422
    )
    buf = io.BytesIO()
    im = Image.new("RGB", (18, 18))
    im.save(buf, "PNG")
    assert (
        client.post(
            P + "/profile/image",
            files={"file": ("photo.png", buf.getvalue(), "image/png")},
        ).status_code
        == 200
    )
    image = client.get(P + "/profiles/researcher/image")
    assert image.headers["content-type"] == "image/jpeg"
    assert Image.open(io.BytesIO(image.content)).getexif() == {}
    assert (
        client.delete(P + "/account").status_code == 200
        and native.get(P + "/me").json() is None
    )


def test_moderation_and_csrf(client):
    assert TestClient(app).post(P + "/auth/register", json={}).status_code == 403
    create_user(client)
    msg = client.post(
        P + "/community",
        json={"title": "Synthetic test", "body": "Repeated measurements."},
    ).json()
    assert msg["id"] == client.get(P + "/community").json()[0]["id"]
    assert (
        client.post(
            P + "/community/" + msg["id"] + "/report",
            json={"reason": "Test moderation"},
        ).status_code
        == 200
    )
    assert client.get(P + "/admin/reports").status_code == 403
    with Session(d.engine) as db:
        db.execute(d.users.update().values(role="admin"))
        db.commit()
    rid = client.get(P + "/admin/reports").json()[0]["id"]
    assert client.post(P + "/admin/reports/" + rid + "/hide").status_code == 200
    assert client.get(P + "/community").json() == []


def test_demo_isolation(client):
    with Session(d.engine) as db:
        seed(db, True)
        db.commit()
    assert client.get(P + "/overview?dataset=demo").json()["metrics"][0] > 100
    assert client.get(P + "/overview").json()["metrics"] == [0, 0, 0, 0]
    assert client.get(P + "/leaderboards").json() == []


def test_deterministic_median():
    assert summarize([1, 3, 5, 7]) == (4, 1.5)


def test_migration_roundtrip(tmp_path):
    from sqlalchemy import create_engine

    url = "sqlite:///" + str(tmp_path / "migrate.db")
    env = {**os.environ, "DATABASE_URL": url}
    for args in [("upgrade", "head"), ("downgrade", "base"), ("upgrade", "head")]:
        subprocess.run(
            [sys.executable, "-m", "alembic", *args],
            env=env,
            check=True,
            capture_output=True,
        )
    assert set(d.metadata.tables) <= set(inspect(create_engine(url)).get_table_names())
