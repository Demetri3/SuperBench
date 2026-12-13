import asyncio, json, os, secrets, time
from collections import defaultdict, deque
from pathlib import Path
from typing import Literal
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, Request, Response, UploadFile, Header, Query
from fastapi.responses import JSONResponse
from sqlalchemy import select, func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi.exceptions import RequestValidationError
from . import db as d
from .contracts import *
from .security import *
from .seed import SPECS
from .research import router, grouped, records

app = FastAPI(
    title="SuperBench Research API",
    version="1.0.0",
    openapi_url="/api/v1/openapi.json",
    docs_url=None,
    redoc_url=None,
)
app.include_router(router)
from .extended import router as extended_router

app.include_router(extended_router)
from fastapi.openapi.docs import get_swagger_ui_html


@app.get("/api/v1/docs", include_in_schema=False)
def api_docs():
    return get_swagger_ui_html(
        openapi_url="/api/v1/openapi.json",
        title="SuperBench API",
        swagger_js_url="/api-docs/swagger-ui-bundle.js",
        swagger_css_url="/api-docs/swagger-ui.css",
        swagger_favicon_url="/icon.svg",
    )


from fastapi import APIRouter

api = APIRouter(prefix="/api/v1")
limiters = {}
salt = os.getenv("RATE_LIMIT_SALT") or secrets.token_hex(32)
from redis.asyncio import Redis

redis_client = (
    Redis.from_url(os.environ["REDIS_URL"]) if os.getenv("REDIS_URL") else None
)


@app.middleware("http")
async def protections(req, call_next):
    path = req.url.path
    if req.method not in ("GET", "HEAD", "OPTIONS"):
        if (
            req.headers.get("sec-fetch-site") == "cross-site"
            or req.headers.get("x-superbench-client") != "1"
        ):
            return JSONResponse(
                {"detail": "A same-origin application request is required."}, 403
            )
        limit = (
            2200000
            if path.endswith("/image")
            else 1050000
            if path.endswith("/upload-test")
            else 96000
        )
        try:
            length = int(req.headers.get("content-length", "0"))
        except ValueError:
            return JSONResponse({"detail": "Invalid body size."}, 400)
        if length > limit:
            return JSONResponse({"detail": "Request exceeds size limit."}, 413)
        chunks = []
        size = 0
        async for chunk in req.stream():
            size += len(chunk)
            if size > limit:
                return JSONResponse({"detail": "Request exceeds size limit."}, 413)
            chunks.append(chunk)
        req._body = b"".join(chunks)
        key = digest(
            salt
            + (req.client.host if req.client else "local")
            + ("auth" if "/auth/" in path else "write")
        )
        stamp = time.monotonic()
        if len(limiters) > 4096:
            for k in list(limiters):
                if not limiters[k] or limiters[k][-1] < stamp - 60:
                    del limiters[k]
        if redis_client:
            bucket = "sb:rate:" + key + ":" + str(int(time.time() / 60))
            async with redis_client.pipeline(transaction=True) as pipe:
                pipe.incr(bucket)
                pipe.expire(bucket, 90)
                count, _ = await pipe.execute()
            if count > (20 if "/auth/" in path else 150):
                return JSONResponse(
                    {"detail": "Too many requests. Try again in one minute."}, 429
                )
        else:
            window = limiters.setdefault(key, deque())
            while window and window[0] < stamp - 60:
                window.popleft()
            if len(window) >= (20 if "/auth/" in path else 150):
                return JSONResponse(
                    {"detail": "Too many requests. Try again in one minute."}, 429
                )
            window.append(stamp)
    response = await call_next(req)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(_, exc):
    return JSONResponse(
        {
            "detail": "Invalid request. Check the fields and measurement values.",
            "fields": [".".join(map(str, e["loc"])) for e in exc.errors()],
        },
        422,
    )


@app.exception_handler(IntegrityError)
async def conflict(_, exc):
    return JSONResponse(
        {"detail": "This record already exists or conflicts with a recent change."}, 409
    )


def public_user(u):
    return {k: u[k] for k in ["id", "username", "verified", "role"]}


@api.get("/status")
def status(db=Depends(d.session)):
    return {
        "status": "operational",
        "demo_available": os.getenv("APP_ENV", "development") == "development"
        and bool(
            db.scalar(select(d.runs.c.id).where(d.runs.c.demo.is_(True)).limit(1))
        ),
        "version": "1.0",
    }


@api.get("/me")
def me(u=Depends(auth)):
    return public_user(u) if u else None


@api.get("/auth/availability")
def availability(name: str, db=Depends(d.session)):
    try:
        key = username(name)
    except ValueError:
        return {"available": False}
    return {
        "available": db.scalar(select(d.users.c.id).where(d.users.c.username == key))
        is None
    }


@api.post("/auth/register", status_code=201)
def register(data: Register, response: Response, db=Depends(d.session)):
    try:
        name = username(data.username)
    except ValueError as e:
        fail(422, str(e))
    owner = d.uid()
    db.execute(
        d.users.insert().values(
            id=owner,
            username=name,
            email=normalized(data.email),
            password_hash=hasher.hash(data.password),
        )
    )
    db.execute(d.profiles.insert().values(user_id=owner, bio=""))
    token = challenge(db, owner, "verification")
    mail_code(data.email, token, "verification")
    cookie(response, new_session(db, owner))
    return {"username": name, "verified": False}


@api.post("/auth/login")
def login(data: Credentials, response: Response, db=Depends(d.session)):
    u = (
        db.execute(
            select(d.users).where(
                d.users.c.username == normalized(data.username),
                d.users.c.demo.is_(False),
            )
        )
        .mappings()
        .first()
    )
    valid = verify(data.password, u["password_hash"] if u else DUMMY)
    if not u or not valid:
        fail(401, "Username or password is incorrect.")
    cookie(response, new_session(db, u["id"]))
    return public_user(u)


@api.post("/auth/logout")
def logout(
    request: Request, response: Response, u=Depends(member), db=Depends(d.session)
):
    token = request.headers.get("authorization", "")[7:] or request.cookies.get(
        "sb_session", ""
    )
    db.execute(d.sessions.delete().where(d.sessions.c.digest == digest(token)))
    response.delete_cookie("sb_session", path="/")
    return {"ok": True}


@api.post("/auth/verify")
def verification(data: Challenge, db=Depends(d.session)):
    owner = redeem(db, data.token, "verification")
    db.execute(d.users.update().where(d.users.c.id == owner).values(verified=True))
    return {"verified": True}


@api.post("/auth/recover")
def recover(data: EmailRequest, db=Depends(d.session)):
    u = (
        db.execute(
            select(d.users).where(
                d.users.c.email == normalized(data.email), d.users.c.demo.is_(False)
            )
        )
        .mappings()
        .first()
    )
    if u:
        mail_code(u["email"], challenge(db, u["id"], "recovery"), "recovery")
    return {
        "message": "If the address is registered, a recovery code will arrive by email."
    }


@api.post("/auth/reset")
def reset(data: Recover, db=Depends(d.session)):
    owner = redeem(db, data.token, "recovery")
    db.execute(
        d.users.update()
        .where(d.users.c.id == owner)
        .values(password_hash=hasher.hash(data.password))
    )
    db.execute(d.sessions.delete().where(d.sessions.c.user_id == owner))
    return {"ok": True}


@api.post("/link/code")
def link_code(u=Depends(member), db=Depends(d.session)):
    return {"code": challenge(db, u["id"], "pair", 300), "expires_in": 300}


@api.post("/link/redeem")
def link_redeem(data: Challenge, db=Depends(d.session)):
    return {
        "access_token": new_session(db, redeem(db, data.token, "pair"), "native"),
        "token_type": "Bearer",
        "expires_in": 604800,
    }


@api.get("/consents")
def consent_list(u=Depends(member), db=Depends(d.session)):
    return (
        db.execute(
            select(d.consents)
            .where(d.consents.c.user_id == u["id"])
            .order_by(d.consents.c.created.desc())
        )
        .mappings()
        .all()
    )


@api.post("/consents")
def consent(data: Permission, u=Depends(member), db=Depends(d.session)):
    db.execute(d.consents.insert().values(user_id=u["id"], **data.model_dump()))
    return {"ok": True}


@api.get("/devices")
def devices(u=Depends(member), db=Depends(d.session)):
    return (
        db.execute(
            select(d.devices, d.configs.c.fields)
            .join(d.configs)
            .where(d.devices.c.user_id == u["id"])
            .order_by(d.devices.c.created.desc())
        )
        .mappings()
        .all()
    )


@api.post("/devices", status_code=201)
def device(
    data: Device, upload_consent: bool = False, u=Depends(member), db=Depends(d.session)
):
    if not upload_consent:
        fail(422, "Review and approve the configuration upload.")
    key = d.uid()
    cid = d.uid()
    db.execute(
        d.devices.insert().values(
            id=key,
            user_id=u["id"],
            name=data.name,
            category=data.fields.get("category", "Other"),
        )
    )
    db.execute(
        d.configs.insert().values(
            id=cid, device_id=key, fields=data.model_dump(exclude={"name"})
        )
    )
    for role in ["cpu", "gpu", "gpu2", "soc"]:
        label = data.fields.get(role)
        if not label:
            continue
        kind = "GPU" if role == "gpu2" else role.upper()
        component = db.scalar(
            select(d.components.c.id).where(
                d.components.c.kind == kind,
                func.lower(d.components.c.name) == normalized(label),
            )
        )
        if component:
            db.execute(
                d.device_components.insert().values(
                    configuration_id=cid, component_id=component, role=role
                )
            )
    db.execute(
        d.consents.insert().values(user_id=u["id"], stage="upload", granted=True)
    )
    return {"id": key}


@api.delete("/devices/{key}")
def delete_device(key: str, u=Depends(member), db=Depends(d.session)):
    if not db.execute(
        d.devices.delete().where(d.devices.c.id == key, d.devices.c.user_id == u["id"])
    ).rowcount:
        fail(404, "Device unavailable.")
    return {"deleted": True}


@api.post("/benchmark-sessions")
def ticket(u=Depends(member), db=Depends(d.session)):
    key = d.uid()
    db.execute(
        d.tickets.insert().values(id=key, user_id=u["id"], expires=time.time() + 900)
    )
    return {"id": key, "expires_in": 900}


@api.post("/runs", status_code=201)
def upload(
    data: Submission,
    idempotency_key: str = Header(min_length=8, max_length=100),
    u=Depends(member),
    db=Depends(d.session),
):
    if data.version_id not in SPECS:
        fail(422, "Unsupported benchmark version.")
    if SPECS[data.version_id][1] == "GPU":
        expected = "WebGPU" if data.version_id == "gpu-webgpu-v1" else "WebGL 2"
        if data.environment.graphics_api != expected:
            fail(422, "Graphics API does not match this workload.")
    sig = canonical(data.model_dump())
    prior = (
        db.execute(
            select(d.runs).where(
                d.runs.c.user_id == u["id"], d.runs.c.idempotency == idempotency_key
            )
        )
        .mappings()
        .first()
    )
    if prior:
        if prior["payload_hash"] != sig:
            fail(409, "Idempotency key was used for a different payload.")
        return {"id": prior["id"], "visibility": prior["visibility"]}
    if not db.execute(
        d.tickets.update()
        .where(
            d.tickets.c.id == data.session_id,
            d.tickets.c.user_id == u["id"],
            d.tickets.c.used.is_(False),
            d.tickets.c.expires > time.time(),
        )
        .values(used=True)
    ).rowcount:
        fail(409, "Session expired or already submitted.")
    sid = d.uid()
    rid = d.uid()
    f = data.configuration.fields
    db.execute(
        d.snapshots.insert().values(
            id=sid,
            user_id=u["id"],
            config_key=canonical(f),
            **data.configuration.model_dump(),
        )
    )
    db.execute(
        d.runs.insert().values(
            id=rid,
            user_id=u["id"],
            snapshot_id=sid,
            version_id=data.version_id,
            environment=data.environment.model_dump(),
            idempotency=idempotency_key,
            payload_hash=sig,
        )
    )
    score, spread = summarize(data.passes)
    db.execute(d.scores.insert().values(run_id=rid, score=score))
    db.execute(
        d.measurements.insert().values(
            run_id=rid, passes=data.passes, unit=SPECS[data.version_id][2]
        )
    )
    eligible = (
        spread <= 0.2
        and not data.environment.interrupted
        and bool(f.get("category"))
        and SPECS[data.version_id][1] not in ("Network", "GPU")
    )
    db.execute(
        d.integrity.insert().values(
            run_id=rid,
            variation=spread,
            status="Self-reported" if eligible else "Limited confidence",
            eligible=eligible,
        )
    )
    for stage in ["benchmark", "upload"]:
        db.execute(
            d.consents.insert().values(user_id=u["id"], stage=stage, granted=True)
        )
    return {"id": rid, "visibility": "private", "score": score}


@api.get("/runs")
def history(u=Depends(member), db=Depends(d.session)):
    return (
        db.execute(
            select(d.runs, d.scores.c.score, d.snapshots.c.fields)
            .join(d.scores)
            .join(d.snapshots)
            .where(d.runs.c.user_id == u["id"])
            .order_by(d.runs.c.created.desc())
        )
        .mappings()
        .all()
    )


@api.get("/runs/{key}")
def run(key: str, u=Depends(auth), db=Depends(d.session)):
    r = (
        db.execute(
            select(
                d.runs,
                d.snapshots.c.fields,
                d.snapshots.c.provenance,
                d.measurements.c.passes,
                d.measurements.c.unit,
                d.scores.c.score,
                d.integrity.c.status,
                d.integrity.c.variation,
                d.users.c.username,
            )
            .select_from(
                d.runs.join(d.snapshots)
                .join(d.measurements)
                .join(d.scores)
                .join(d.integrity)
                .join(d.users, d.runs.c.user_id == d.users.c.id)
            )
            .where(d.runs.c.id == key)
        )
        .mappings()
        .first()
    )
    if (
        not r
        or r["demo"]
        and os.getenv("APP_ENV", "development") != "development"
        or r["visibility"] == "private"
        and (not u or u["id"] != r["user_id"])
    ):
        fail(404, "Benchmark unavailable.")
    return {k: v for k, v in r.items() if k not in ("idempotency", "payload_hash")}


@api.put("/runs/{key}/visibility")
def visibility(key: str, data: Visibility, u=Depends(member), db=Depends(d.session)):
    if data.visibility != "private" and (not data.publish_consent or not u["verified"]):
        fail(403, "Verify your email and explicitly approve sharing.")
    if not db.execute(
        d.runs.update()
        .where(d.runs.c.id == key, d.runs.c.user_id == u["id"])
        .values(visibility=data.visibility)
    ).rowcount:
        fail(404, "Benchmark unavailable.")
    db.execute(
        d.consents.insert().values(
            user_id=u["id"], stage="publish", granted=data.visibility != "private"
        )
    )
    return data


@api.delete("/runs/{key}")
def delete_run(key: str, u=Depends(member), db=Depends(d.session)):
    sid = db.scalar(
        d.runs.delete()
        .where(d.runs.c.id == key, d.runs.c.user_id == u["id"])
        .returning(d.runs.c.snapshot_id)
    )
    if not sid:
        fail(404, "Benchmark unavailable.")
    if not db.scalar(select(d.runs.c.id).where(d.runs.c.snapshot_id == sid).limit(1)):
        db.execute(d.snapshots.delete().where(d.snapshots.c.id == sid))
    for stored in db.execute(
        select(d.analysis).where(d.analysis.c.user_id == u["id"])
    ).mappings():
        if stored["report"].get("run_id") == key:
            db.execute(d.analysis.delete().where(d.analysis.c.id == stored["id"]))
    return {"deleted": True}


@api.get("/profiles/{name}")
def profile(name: str, db=Depends(d.session)):
    u = (
        db.execute(
            select(d.users).where(
                d.users.c.username == normalized(name), d.users.c.demo.is_(False)
            )
        )
        .mappings()
        .first()
    )
    if not u:
        fail(404, "Profile unavailable.")
    public = (
        db.execute(
            select(d.runs.c.id, d.runs.c.version_id, d.runs.c.created, d.scores.c.score)
            .join(d.scores)
            .where(d.runs.c.user_id == u["id"], d.runs.c.visibility == "public")
            .order_by(d.runs.c.created.desc())
        )
        .mappings()
        .all()
    )
    return {
        "username": u["username"],
        "id": u["id"],
        "bio": db.scalar(
            select(d.profiles.c.bio).where(d.profiles.c.user_id == u["id"])
        ),
        "runs": public,
        "followers": db.scalar(
            select(func.count())
            .select_from(d.followers)
            .where(d.followers.c.target_id == u["id"])
        ),
        "image": bool(
            db.scalar(select(d.images.c.id).where(d.images.c.user_id == u["id"]))
        ),
    }


class Bio(Strict):
    bio: str = Field(max_length=350)


@api.put("/profile")
def edit_profile(data: Bio, u=Depends(member), db=Depends(d.session)):
    db.execute(
        d.profiles.update().where(d.profiles.c.user_id == u["id"]).values(bio=data.bio)
    )
    return data


@api.post("/profile/image")
async def avatar(file: UploadFile, u=Depends(member), db=Depends(d.session)):
    raw = await file.read(2097153)
    if len(raw) > 2097152:
        fail(413, "Image exceeds 2 MB.")
    key = digest("avatar-" + u["id"])
    data = clean_image(raw)
    object_store(key, data)
    db.execute(d.images.delete().where(d.images.c.user_id == u["id"]))
    db.execute(d.images.insert().values(user_id=u["id"], object_key=key))
    return {"ok": True}


@api.get("/profiles/{name}/image")
def avatar_get(name: str, db=Depends(d.session)):
    key = db.scalar(
        select(d.images.c.object_key)
        .join(d.users)
        .where(d.users.c.username == normalized(name))
    )
    if not key:
        fail(404, "No profile picture.")
    return Response(object_store(key), media_type="image/jpeg")


@api.get("/community")
def community(run_id: str = "", u=Depends(auth), db=Depends(d.session)):
    stmt = (
        select(d.comments, d.users.c.username)
        .join(d.users)
        .where(d.comments.c.hidden.is_(False))
    )
    if run_id:
        r = run(run_id, u, db)
        if r["visibility"] != "public":
            return []
        stmt = stmt.where(d.comments.c.run_id == run_id)
    else:
        stmt = stmt.where(d.comments.c.run_id.is_(None))
    if u:
        stmt = stmt.where(
            ~d.comments.c.user_id.in_(
                select(d.blocks.c.target_id).where(d.blocks.c.user_id == u["id"])
            ),
            ~d.comments.c.user_id.in_(
                select(d.blocks.c.user_id).where(d.blocks.c.target_id == u["id"])
            ),
        )
    return (
        db.execute(stmt.order_by(d.comments.c.created.desc()).limit(100))
        .mappings()
        .all()
    )


@api.post("/community")
def post(data: Discussion, u=Depends(member), db=Depends(d.session)):
    if not u["verified"]:
        fail(403, "Verify your email to post publicly.")
    if data.run_id:
        r = run(data.run_id, u, db)
        if r["visibility"] != "public" or r["demo"]:
            fail(403, "Comments require a public community result.")
        opts = (
            db.scalar(
                select(d.preferences.c.options).where(
                    d.preferences.c.user_id == r["user_id"]
                )
            )
            or {}
        )
        if not opts.get("allow_comments", True):
            fail(403, "Comments are disabled for this researcher.")
        if db.scalar(
            select(d.blocks.c.id).where(
                or_(
                    (d.blocks.c.user_id == u["id"])
                    & (d.blocks.c.target_id == r["user_id"]),
                    (d.blocks.c.target_id == u["id"])
                    & (d.blocks.c.user_id == r["user_id"]),
                )
            )
        ):
            fail(403, "Comments unavailable.")
    elif not data.title:
        fail(422, "Add a discussion title.")
    key = d.uid()
    db.execute(d.comments.insert().values(id=key, user_id=u["id"], **data.model_dump()))
    return {"id": key}


@api.post("/community/{key}/report")
def report(key: str, data: Report, u=Depends(member), db=Depends(d.session)):
    if not db.scalar(select(d.comments.c.id).where(d.comments.c.id == key)):
        fail(404, "Comment unavailable.")
    db.execute(
        d.reports.insert().values(user_id=u["id"], comment_id=key, reason=data.reason)
    )
    return {"reported": True}


@api.post("/social/{action}/{key}")
def social(
    action: Literal["follow", "block", "like", "bookmark"],
    key: str,
    u=Depends(member),
    db=Depends(d.session),
):
    if action in ("like", "bookmark"):
        r = run(key, u, db)
        if r["visibility"] != "public" or r["demo"]:
            fail(403, "Choose a public community result.")
        table = {"like": d.likes, "bookmark": d.bookmarks}[action]
        col = "run_id"
    else:
        if key == u["id"] or not db.scalar(
            select(d.users.c.id).where(d.users.c.id == key, d.users.c.demo.is_(False))
        ):
            fail(422, "Select another community member.")
        opts = (
            db.scalar(
                select(d.preferences.c.options).where(d.preferences.c.user_id == key)
            )
            or {}
        )
        if action == "follow" and not opts.get("allow_follows", True):
            fail(403, "Following is disabled for this researcher.")
        if action == "follow" and db.scalar(
            select(d.blocks.c.id).where(
                or_(
                    (d.blocks.c.user_id == key) & (d.blocks.c.target_id == u["id"]),
                    (d.blocks.c.target_id == key) & (d.blocks.c.user_id == u["id"]),
                )
            )
        ):
            fail(403, "Following unavailable.")
        table = {"follow": d.followers, "block": d.blocks}[action]
        col = "target_id"
    cond = (table.c.user_id == u["id"]) & (table.c[col] == key)
    if db.execute(table.delete().where(cond)).rowcount:
        return {"active": False}
    db.execute(table.insert().values(user_id=u["id"], **{col: key}))
    if action == "block":
        db.execute(
            d.followers.delete().where(
                or_(
                    (d.followers.c.user_id == u["id"])
                    & (d.followers.c.target_id == key),
                    (d.followers.c.target_id == u["id"])
                    & (d.followers.c.user_id == key),
                )
            )
        )
    if action == "follow":
        db.execute(
            d.notifications.insert().values(
                user_id=key, message=u["username"] + " followed your research profile."
            )
        )
    return {"active": True}


@api.get("/notifications")
def notes(u=Depends(member), db=Depends(d.session)):
    return (
        db.execute(
            select(d.notifications)
            .where(d.notifications.c.user_id == u["id"])
            .order_by(d.notifications.c.created.desc())
            .limit(100)
        )
        .mappings()
        .all()
    )


@api.post("/notifications/read")
def read_notes(u=Depends(member), db=Depends(d.session)):
    db.execute(
        d.notifications.update()
        .where(d.notifications.c.user_id == u["id"])
        .values(is_read=True)
    )
    return {"ok": True}


@api.get("/privacy/export")
def export(u=Depends(member), db=Depends(d.session)):
    data = {
        "schema_version": 1,
        "user": {k: u[k] for k in ("username", "email", "verified", "created")},
    }
    for table in [
        d.profiles,
        d.devices,
        d.snapshots,
        d.consents,
        d.preferences,
        d.followers,
        d.blocks,
        d.comments,
        d.likes,
        d.bookmarks,
        d.notifications,
        d.reports,
        d.analysis,
        d.audit,
    ]:
        data[table.name] = (
            db.execute(select(table).where(table.c.user_id == u["id"])).mappings().all()
        )
    data["devices"] = devices(u, db)
    data["runs"] = [run(r["id"], u, db) for r in history(u, db)]
    return data


@api.delete("/account")
def remove_account(response: Response, u=Depends(member), db=Depends(d.session)):
    key = db.scalar(select(d.images.c.object_key).where(d.images.c.user_id == u["id"]))
    if key:
        object_store(key, delete=True)
    db.execute(d.users.delete().where(d.users.c.id == u["id"]))
    response.delete_cookie("sb_session")
    return {"deleted": True}


@api.get("/admin/reports")
def admin_reports(u=Depends(admin), db=Depends(d.session)):
    return (
        db.execute(
            select(d.reports, d.comments.c.body)
            .join(d.comments)
            .where(d.reports.c.status == "open")
        )
        .mappings()
        .all()
    )


@api.post("/admin/reports/{key}/{action}")
def moderate(
    key: str,
    action: Literal["hide", "dismiss"],
    u=Depends(admin),
    db=Depends(d.session),
):
    cid = db.scalar(
        d.reports.update()
        .where(d.reports.c.id == key)
        .values(status=action)
        .returning(d.reports.c.comment_id)
    )
    if not cid:
        fail(404, "Report unavailable.")
    if action == "hide":
        db.execute(
            d.comments.update().where(d.comments.c.id == cid).values(hidden=True)
        )
    db.execute(d.moderation.insert().values(user_id=u["id"], action=action, target=cid))
    return {"ok": True}


@api.get("/network/ping")
def ping():
    return {"ok": True}


@api.get("/network/download-test")
def network_down():
    return Response(
        bytes(1048576),
        media_type="application/octet-stream",
        headers={"Content-Encoding": "identity"},
    )


@api.post("/network/upload-test")
async def network_up(request: Request):
    return {"received": len(await request.body())}


app.include_router(api)
