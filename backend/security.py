import io, os, secrets, smtplib, time
from pathlib import Path
from email.message import EmailMessage
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, InvalidHashError
from PIL import Image, UnidentifiedImageError
from . import db as d
from .contracts import digest

hasher = PasswordHasher()
DUMMY = hasher.hash(secrets.token_urlsafe(32))


def fail(status, message):
    raise HTTPException(status, message)


def auth(request: Request, db=Depends(d.session)):
    token = request.cookies.get("sb_session", "")
    header = request.headers.get("authorization", "")
    kind = "browser"
    if header.startswith("Bearer "):
        token = header[7:]
        kind = "native"
    if not token:
        return None
    return (
        db.execute(
            select(d.users)
            .join(d.sessions)
            .where(
                d.sessions.c.digest == digest(token),
                d.sessions.c.kind == kind,
                d.sessions.c.expires > time.time(),
            )
        )
        .mappings()
        .first()
    )


def member(u=Depends(auth)):
    if not u:
        fail(401, "Sign in to access this workspace.")
    return u


def admin(u=Depends(member)):
    if u["role"] != "admin":
        fail(403, "Administrator access required.")
    return u


def new_session(db, owner, kind="browser"):
    token = secrets.token_urlsafe(48)
    db.execute(
        d.sessions.insert().values(
            user_id=owner,
            digest=digest(token),
            kind=kind,
            expires=time.time() + 86400 * 7,
        )
    )
    return token


def cookie(response, token):
    response.set_cookie(
        "sb_session",
        token,
        max_age=604800,
        httponly=True,
        secure=os.getenv("SECURE_COOKIES", "false") == "true",
        samesite="lax",
        path="/",
    )


def challenge(db, owner, kind, ttl=1800):
    token = secrets.token_urlsafe(32)
    db.execute(
        d.challenges.delete().where(
            d.challenges.c.user_id == owner, d.challenges.c.kind == kind
        )
    )
    db.execute(
        d.challenges.insert().values(
            user_id=owner, digest=digest(token), kind=kind, expires=time.time() + ttl
        )
    )
    return token


def redeem(db, token, kind):
    owner = db.scalar(
        d.challenges.delete()
        .where(
            d.challenges.c.digest == digest(token),
            d.challenges.c.kind == kind,
            d.challenges.c.expires > time.time(),
        )
        .returning(d.challenges.c.user_id)
    )
    if not owner:
        fail(400, "This code has expired or was already used.")
    return owner


def mail_code(email, token, kind):
    message = EmailMessage()
    message["Subject"] = "SuperBench " + kind + " code"
    message["From"] = os.getenv("SMTP_FROM", "superbench@localhost")
    message["To"] = email
    message.set_content("Enter this code in SuperBench within 30 minutes.\n\n" + token)
    if os.getenv("SMTP_HOST"):
        with smtplib.SMTP(
            os.environ["SMTP_HOST"], int(os.getenv("SMTP_PORT", "587")), timeout=8
        ) as smtp:
            if os.getenv("SMTP_STARTTLS", "true") == "true":
                smtp.starttls()
            if os.getenv("SMTP_USER"):
                smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            smtp.send_message(message)
    elif os.getenv("APP_ENV", "development") == "development":
        folder = Path(os.getenv("DEV_MAILBOX", ".local/mailbox"))
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        path = folder / (secrets.token_hex(16) + ".eml")
        with open(os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as f:
            f.write(message.as_string())
    else:
        fail(503, "Email delivery has not been configured.")


def verify(password, hashed):
    try:
        return hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def clean_image(data):
    try:
        with Image.open(io.BytesIO(data)) as source:
            if (
                source.format not in {"PNG", "JPEG", "WEBP"}
                or max(source.size) > 4096
                or source.width * source.height > 12000000
            ):
                raise ValueError()
            source.load()
            source.thumbnail((384, 384))
            safe = Image.new("RGB", source.size)
            safe.paste(source.convert("RGB"))
            out = io.BytesIO()
            safe.save(out, format="JPEG", quality=85)
            return out.getvalue()
    except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError):
        fail(
            422,
            "Choose a JPEG, PNG or WebP image up to 4096 pixels per side and 12 megapixels.",
        )


def object_store(key, data=None, delete=False):
    if not key.isalnum():
        fail(400, "Invalid image key.")
    if os.getenv("S3_BUCKET"):
        import boto3

        s3 = boto3.client("s3", endpoint_url=os.getenv("S3_ENDPOINT_URL"))
        args = {"Bucket": os.environ["S3_BUCKET"], "Key": "avatars/" + key}
        if delete:
            s3.delete_object(**args)
        elif data is not None:
            s3.put_object(**args, Body=data, ContentType="image/jpeg")
        else:
            return s3.get_object(**args)["Body"].read()
    else:
        folder = Path(os.getenv("IMAGE_DIR", ".local/avatars"))
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / key
        if delete:
            path.unlink(missing_ok=True)
        elif data is not None:
            path.write_bytes(data)
        elif path.exists():
            return path.read_bytes()
        else:
            fail(404, "Profile image unavailable.")
