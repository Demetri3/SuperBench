from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta
from statistics import median
import os
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from . import db as d
from .seed import SPECS
from .security import fail
from .contracts import normalized, FIELDS

router = APIRouter(prefix="/api/v1")


def records(db, dataset, version=None):
    if dataset == "demo" and os.getenv("APP_ENV", "development") != "development":
        return []
    stmt = (
        select(
            d.runs.c.id,
            d.runs.c.user_id,
            d.runs.c.created,
            d.runs.c.version_id,
            d.runs.c.environment,
            d.snapshots.c.config_key,
            d.snapshots.c.fields,
            d.scores.c.score,
            d.integrity.c.variation,
            d.integrity.c.status,
            d.integrity.c.eligible,
            d.users.c.username,
        )
        .select_from(
            d.runs.join(d.snapshots)
            .join(d.scores)
            .join(d.integrity)
            .join(d.users, d.runs.c.user_id == d.users.c.id)
        )
        .where(d.runs.c.demo == (dataset == "demo"), d.runs.c.visibility == "public")
    )
    if version:
        stmt = stmt.where(d.runs.c.version_id == version)
    return [dict(r) for r in db.execute(stmt).mappings()]


def grouped(rows):
    groups = defaultdict(list)
    for r in rows:
        groups[r["config_key"], r["version_id"]].append(r)
    out = []
    for (key, ver), rs in groups.items():
        values = sorted(r["score"] for r in rs)
        n = len(rs)
        out.append(
            {
                "key": key,
                "version": ver,
                "fields": rs[0]["fields"],
                "samples": n,
                "contributors": len(set(r["user_id"] for r in rs)),
                "median": round(median(values), 2),
                "p10": values[int((n - 1) * 0.1)],
                "p90": values[int((n - 1) * 0.9)],
                "unit": SPECS[ver][2],
                "category": SPECS[ver][1],
                "latest": max(r["created"] for r in rs),
                "evidence": ("Limited sample" if n < 5 else "Repeated measurements"),
                "example": rs[0]["id"],
            }
        )
    return out


@router.get("/overview")
def overview(
    dataset: str = "community",
    days: int = Query(30, ge=7, le=90),
    db=Depends(d.session),
):
    rows = records(db, dataset)
    today = datetime.now(timezone.utc).date()
    days_ = [(today - timedelta(days=i)).isoformat() for i in reversed(range(days))]
    buckets = {day: [] for day in days_}
    for row in rows:
        if row["created"][:10] in buckets:
            buckets[row["created"][:10]].append(row)
    activity = []
    trends = [[], [], [], []]

    def metrics(rs):
        return [
            len(rs),
            len({r["config_key"] for r in rs}),
            len({r["user_id"] for r in rs}),
            len(
                {
                    v
                    for r in rs
                    for k, v in r["fields"].items()
                    if k in ("cpu", "gpu", "soc")
                }
            ),
        ]

    for day, rs in buckets.items():
        cats = Counter(SPECS[r["version_id"]][1] for r in rs)
        activity.append(
            {
                "date": day,
                "CPU": cats["CPU"],
                "GPU": cats["GPU"],
                "Memory": cats["Memory"],
                "total": len(rs),
            }
        )
        for i, v in enumerate(metrics(rs)):
            trends[i].append(v)
    popular = {}
    for key in ["cpu", "gpu"]:
        pop = Counter(r["fields"][key] for r in rows if r["fields"].get(key))
        total = sum(pop.values())
        popular[key] = [
            {"name": k, "count": v, "share": round(v / total * 100, 1)}
            for k, v in pop.most_common(4)
        ]
    groups = sorted(grouped(rows), key=lambda g: (-g["samples"], g["key"]))
    return {
        "metrics": metrics(rows),
        "trends": trends,
        "activity": activity,
        "popular": popular,
        "trending": groups[:6],
        "recent": sorted(rows, key=lambda r: r["created"], reverse=True)[:5],
        "dataset": dataset,
    }


@router.get("/discover")
def discover(
    q: str = "",
    filters: str = "{}",
    mode: str = "custom",
    sort: str = "samples",
    dataset: str = "community",
    version: str = "cpu-int-v1",
    cursor: int = Query(0, ge=0),
    db=Depends(d.session),
):
    import json

    try:
        selected = json.loads(filters)
    except ValueError:
        fail(422, "Invalid filter JSON.")
    if (
        not isinstance(selected, dict)
        or set(selected) - set(FIELDS)
        or any(not isinstance(v, str) for v in selected.values())
    ):
        fail(422, "Invalid configuration filters.")
    groups = grouped(records(db, dataset, version or None))
    out = []
    weights = {"cpu": 4, "gpu": 4, "ram": 2}
    lookup = {}
    for c in db.execute(select(d.components)).mappings():
        for name in [c["name"], *(c["aliases"] or [])]:
            lookup[(c["kind"], normalized(name))] = c["id"]

    def same(k, a, b):
        if (
            not a
            or not b
            or normalized(a) in {"unknown", "unavailable", "unspecified"}
            or normalized(b) in {"unknown", "unavailable", "unspecified"}
        ):
            return False
        if k in {"cpu", "gpu", "soc", "gpu2"}:
            kind = "GPU" if k == "gpu2" else k.upper()
            left = lookup.get((kind, normalized(a)))
            right = lookup.get((kind, normalized(b)))
            if mode == "exact" or left or right:
                return left is not None and left == right
        return normalized(a) == normalized(b)

    for g in groups:
        f = g["fields"]
        if mode == "exact" and not any(
            k in selected for k in ("cpu", "gpu", "soc", "gpu2")
        ):
            continue
        if q and normalized(q) not in normalized(" ".join(f.values())):
            continue
        matches = [k for k, v in selected.items() if same(k, f.get(k), v)]
        total = sum(weights.get(k, 1) for k in selected)
        similarity = (
            round(100 * sum(weights.get(k, 1) for k in matches) / total)
            if total
            else None
        )
        if selected and (
            not matches or (mode != "similar" and len(matches) != len(selected))
        ):
            continue
        g.update(similarity=similarity, matches=matches)
        out.append(g)
    out.sort(
        key=lambda g: (
            g["similarity"] or 0,
            g.get(sort, g["samples"])
            if sort in ["samples", "median", "latest", "contributors"]
            else g["samples"],
        ),
        reverse=True,
    )
    return {
        "items": out[cursor : cursor + 30],
        "total": len(out),
        "next": cursor + 30 if cursor + 30 < len(out) else None,
    }


@router.get("/configurations/{key}")
def configuration(
    key: str,
    dataset: str = "community",
    version: str = "cpu-int-v1",
    db=Depends(d.session),
):
    rows = [r for r in records(db, dataset, version) if r["config_key"] == key]
    if not rows:
        fail(404, "Public configuration unavailable in this dataset.")
    return {
        **grouped(rows)[0],
        "runs": sorted(rows, key=lambda r: r["created"], reverse=True)[:50],
    }


@router.get("/compare")
def compare(
    keys: str,
    version: str = "cpu-int-v1",
    dataset: str = "community",
    db=Depends(d.session),
):
    ids = list(dict.fromkeys(keys.split(",")))
    if not 2 <= len(ids) <= 4:
        fail(422, "Choose two to four different configurations.")
    configs = [configuration(k, dataset, version, db) for k in ids]
    if len({c["fields"].get("category") for c in configs}) > 1:
        fail(422, "Select configurations in the same device category.")
    return {"items": configs, "version": version}


@router.get("/leaderboards")
def leaderboard(
    version: str = "cpu-int-v1",
    category: str = "Desktop PC",
    os: str = "",
    cpu: str = "",
    gpu: str = "",
    tuning: str = "",
    key: str = "",
    period: int = Query(0, ge=0, le=365),
    db=Depends(d.session),
):
    rows = records(db, "community", version)
    seen = set()
    out = []
    cut = (datetime.now(timezone.utc) - timedelta(days=period)).isoformat()
    for r in sorted(rows, key=lambda r: (-r["score"], r["created"], r["id"])):
        f = r["fields"]
        if (
            not r["eligible"]
            or r["user_id"] in seen
            or (period and r["created"] < cut)
            or f.get("category") != category
        ):
            continue
        if (
            any(
                v and f.get(k) != v
                for k, v in [
                    ("os", os),
                    ("cpu", cpu),
                    ("gpu", gpu),
                    ("overclock", tuning),
                ]
            )
            or key
            and key != r["config_key"]
        ):
            continue
        seen.add(r["user_id"])
        out.append({**r, "rank": len(out) + 1})
    return out[:100]


@router.get("/intelligence")
def intelligence(
    dimension: str = "os",
    dataset: str = "community",
    version: str = "cpu-int-v1",
    db=Depends(d.session),
):
    if dimension not in ["os", "driver", "updates", "bios", "kernel", "power"]:
        fail(422, "Unsupported analysis dimension.")
    rows = records(db, dataset, version)
    cohorts = defaultdict(lambda: defaultdict(list))
    for r in rows:
        f = r["fields"]
        if all(f.get(k) for k in ["cpu", "gpu", "ram", dimension]):
            cohorts[(f["cpu"], f["gpu"], f["ram"], f.get("category", "Other"))][
                f[dimension]
            ].append(r)
    out = []
    for hardware, variants in cohorts.items():
        values = []
        for label, rs in variants.items():
            values.append(
                {
                    "label": label,
                    "median": round(median(r["score"] for r in rs), 2),
                    "n": len(rs),
                    "users": len(set(r["user_id"] for r in rs)),
                    "record": rs[0]["id"],
                }
            )
        if len(values) > 1:
            out.append(
                {
                    "hardware": hardware,
                    "variants": sorted(values, key=lambda x: -x["median"]),
                    "latest": max(r["created"] for rs in variants.values() for r in rs),
                }
            )
    return {
        "items": sorted(out, key=lambda x: -sum(v["n"] for v in x["variants"]))[:24],
        "unit": SPECS.get(version, ("", "", ""))[2],
        "dimension": dimension,
    }


@router.get("/hardware")
def hardware(
    q: str = "", kind: str = "", cursor: int = Query(0, ge=0), db=Depends(d.session)
):
    stmt = (
        select(d.components, d.sources.c.url, d.sources.c.retrieved, d.sources.c.status)
        .outerjoin(d.sources)
        .where(d.components.c.name.icontains(q, autoescape=True))
    )
    if kind:
        stmt = stmt.where(d.components.c.kind == kind)
    return [
        dict(r)
        for r in db.execute(
            stmt.order_by(d.components.c.name).offset(cursor).limit(60)
        ).mappings()
    ]


@router.get("/definitions")
def definitions():
    return [
        {
            "id": k,
            "name": v[0],
            "category": v[1],
            "unit": v[2],
            "parameters": v[3],
            "version": "1.0",
            "scoring": "median-v1",
        }
        for k, v in SPECS.items()
    ]
