"""Explicitly requested analysis, account preferences and catalog curation."""

from datetime import datetime, timezone, timedelta
import os
import numpy as np
from sqlalchemy import select, func
from fastapi import APIRouter, Depends
from . import db as d
from .contracts import Strict, Field, username, normalized
from .research import records
from .security import member, admin, fail
from typing import Literal

router = APIRouter(prefix="/api/v1")


class AnalysisRequest(Strict):
    run_id: str = Field(max_length=64)
    research_consent: Literal[True]


@router.post("/advisor")
def analyze(data: AnalysisRequest, u=Depends(member), db=Depends(d.session)):
    r = (
        db.execute(
            select(
                d.runs, d.snapshots.c.fields, d.scores.c.score, d.integrity.c.variation
            )
            .join(d.snapshots)
            .join(d.scores)
            .join(d.integrity)
            .where(d.runs.c.id == data.run_id, d.runs.c.user_id == u["id"])
        )
        .mappings()
        .first()
    )
    if not r:
        fail(404, "Private benchmark unavailable.")
    f = r["fields"]
    criteria = ["cpu", "gpu", "ram", "category"]
    cohort = [
        x
        for x in records(db, "community", r["version_id"])
        if x["user_id"] != u["id"]
        and all(
            f.get(k) and normalized(x["fields"].get(k, "")) == normalized(f[k])
            for k in criteria
        )
        and x["variation"] <= 0.2
    ]
    # Independent contributors receive equal weight, including repeat submitters.
    by_user = {}
    for x in cohort:
        by_user.setdefault(x["user_id"], []).append(x["score"])
    values = np.array([np.median(scores) for scores in by_user.values()])
    report = {
        "run_id": r["id"],
        "workload": r["version_id"],
        "observed": r["score"],
        "reference_count": len(cohort),
        "contributors": len(values),
        "references": [x["id"] for x in cohort[:12]],
        "methodology": "/methodology",
        "method": "Contributor medians with deterministic percentile bootstrap",
        "analysis_version": "1.0",
        "created": d.now(),
    }
    if len(values) < 5:
        report.update(
            status="Insufficient evidence",
            finding="At least five other contributors with matching CPU, GPU, RAM and device category are needed.",
            action="Record missing hardware fields and repeat the workload under documented conditions.",
        )
    else:
        center = float(np.median(values))
        rng = np.random.default_rng(1701)
        boots = [
            float(np.median(rng.choice(values, len(values), replace=True)))
            for _ in range(500)
        ]
        lo, hi = np.percentile(boots, [2.5, 97.5])
        report.update(
            status="Matched cohort available",
            baseline=center,
            interval=[float(lo), float(hi)],
            difference_pct=round(100 * (r["score"] / center - 1), 2),
            finding="The reference is a median across independent contributors. Its interval estimates sampling uncertainty and excludes systematic measurement error.",
            action="Repeat the same workload three times with the original power profile and stable cooling before testing a single reversible change.",
        )
    if r["variation"] > 0.2:
        report["quality"] = (
            "High within-run variance. Repeat this measurement before interpreting differences."
        )
    db.execute(
        d.consents.insert().values(user_id=u["id"], stage="research", granted=True)
    )
    db.execute(
        d.analysis.insert().values(
            user_id=u["id"], evidence=report["references"], report=report
        )
    )
    return report


class Options(Strict):
    allow_follows: bool = True
    allow_comments: bool = True


@router.get("/preferences")
def get_options(u=Depends(member), db=Depends(d.session)):
    return (
        db.scalar(
            select(d.preferences.c.options).where(d.preferences.c.user_id == u["id"])
        )
        or Options().model_dump()
    )


@router.put("/preferences")
def set_options(data: Options, u=Depends(member), db=Depends(d.session)):
    db.execute(d.preferences.delete().where(d.preferences.c.user_id == u["id"]))
    db.execute(
        d.preferences.insert().values(user_id=u["id"], options=data.model_dump())
    )
    return data


class Rename(Strict):
    name: str = Field(min_length=3, max_length=28)


@router.put("/profile/username")
def rename(data: Rename, u=Depends(member), db=Depends(d.session)):
    try:
        name = username(data.name)
    except ValueError as e:
        fail(422, str(e))
    db.execute(select(d.users.c.id).where(d.users.c.id == u["id"]).with_for_update())
    since = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    if db.scalar(
        select(d.audit.c.id)
        .where(
            d.audit.c.user_id == u["id"],
            d.audit.c.action == "username_changed",
            d.audit.c.created >= since,
        )
        .limit(1)
    ):
        fail(429, "A username change is available once every 30 days.")
    db.execute(d.users.update().where(d.users.c.id == u["id"]).values(username=name))
    db.execute(d.audit.insert().values(user_id=u["id"], action="username_changed"))
    return {"username": name}


class CatalogEntry(Strict):
    name: str = Field(min_length=2, max_length=100)
    kind: Literal[
        "CPU",
        "GPU",
        "SOC",
        "RAM",
        "Motherboard",
        "Storage",
        "Smartphone",
        "Tablet",
        "Laptop",
        "Handheld",
        "OS",
        "Driver",
        "Firmware",
        "Update",
    ]
    vendor: str = Field(max_length=60)
    submission_consent: Literal[True]


@router.post("/hardware/suggestions")
def suggest(data: CatalogEntry, u=Depends(member), db=Depends(d.session)):
    if not u["verified"]:
        fail(403, "Verify email before contributing catalog records.")
    sid = d.uid()
    cid = d.uid()
    db.execute(
        d.sources.insert().values(
            id=sid,
            name="Community suggestion",
            status="Pending review",
            retrieved=d.now(),
        )
    )
    db.execute(
        d.components.insert().values(
            id=cid,
            source_id=sid,
            kind=data.kind,
            name=data.name,
            vendor=data.vendor,
            verified=False,
        )
    )
    db.execute(d.audit.insert().values(user_id=u["id"], action="catalog_suggestion"))
    return {"id": cid, "status": "Pending review"}


class CatalogReview(Strict):
    name: str = Field(min_length=2, max_length=100)
    vendor: str = Field(max_length=60)
    source_url: str = Field(pattern=r"^https://[^\s]+$", max_length=600)
    aliases: list[str] = Field(default_factory=list, max_length=20)


@router.put("/admin/hardware/{key}")
def review(key: str, data: CatalogReview, u=Depends(admin), db=Depends(d.session)):
    sid = db.scalar(
        d.components.update()
        .where(d.components.c.id == key)
        .values(
            name=data.name,
            vendor=data.vendor,
            aliases=[a[:100] for a in data.aliases],
            verified=True,
        )
        .returning(d.components.c.source_id)
    )
    if not sid:
        fail(404, "Component unavailable.")
    db.execute(
        d.sources.update()
        .where(d.sources.c.id == sid)
        .values(url=data.source_url, status="Reviewed", retrieved=d.now())
    )
    db.execute(
        d.moderation.insert().values(
            user_id=u["id"], action="review_component", target=key
        )
    )
    return {"id": key}


@router.post("/admin/hardware/{duplicate}/merge/{canonical}")
def merge(duplicate: str, canonical: str, u=Depends(admin), db=Depends(d.session)):
    if duplicate == canonical:
        fail(422, "Select different components.")
    rows = (
        db.execute(
            select(d.components)
            .where(d.components.c.id.in_([duplicate, canonical]))
            .with_for_update()
        )
        .mappings()
        .all()
    )
    if len(rows) != 2 or rows[0]["kind"] != rows[1]["kind"]:
        fail(422, "Both components must exist in the same category.")
    old = next(x for x in rows if x["id"] == duplicate)
    target = next(x for x in rows if x["id"] == canonical)
    db.execute(
        d.device_components.update()
        .where(d.device_components.c.component_id == duplicate)
        .values(component_id=canonical)
    )
    aliases = sorted(set(target["aliases"] + old["aliases"] + [old["name"]]))
    db.execute(
        d.components.update()
        .where(d.components.c.id == canonical)
        .values(aliases=aliases)
    )
    db.execute(d.components.delete().where(d.components.c.id == duplicate))
    db.execute(
        d.moderation.insert().values(
            user_id=u["id"], action="merge_component", target=canonical
        )
    )
    return {"id": canonical, "aliases": aliases}
