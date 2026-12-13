"""Reference definitions and optional synthetic development fixtures."""

import os, random
from datetime import datetime, timezone, timedelta
from sqlalchemy import select
from sqlalchemy.orm import Session
from . import db as d
from .contracts import canonical, summarize

SPECS = {
    "native-python-int-v1": (
        "Native Python integer throughput",
        "Native CPU",
        "Mops/s",
        {"iterations": 200000},
    ),
    "mem-allocate-v1": ("Typed array allocation", "Memory", "MB/s", {"bytes": 1048576}),
    "mem-stream-v1": (
        "Sequential memory reads",
        "Memory",
        "GB/s",
        {"elements": 4194304},
    ),
    "storage-random-v1": (
        "Temporary file random reads",
        "Storage",
        "reads/s",
        {"bytes": 4194304, "block": 4096, "reads": 64},
    ),
    "network-latency-v1": (
        "Application request rate",
        "Network",
        "requests/s",
        {"requests": 5},
    ),
    "cpu-int-v1": ("Integer throughput", "CPU", "Mops/s", {"iterations": 1800000}),
    "cpu-float-v1": (
        "Floating-point throughput",
        "CPU",
        "Mops/s",
        {"iterations": 600000},
    ),
    "cpu-wasm-v1": (
        "WebAssembly integer throughput",
        "CPU",
        "Mops/s",
        {"iterations": 1800000},
    ),
    "cpu-matrix-v1": ("Matrix multiplication", "CPU", "MFLOP/s", {"dimension": 64}),
    "cpu-crypto-v1": ("SHA-256 throughput", "CPU", "MB/s", {"bytes": 4194304}),
    "cpu-zip-v1": ("Compression round trip", "CPU", "MB/s", {"bytes": 1048576}),
    "cpu-physics-v1": ("Particle integration", "CPU", "Msteps/s", {"particles": 8192}),
    "cpu-multi-v1": (
        "Two-worker integer throughput",
        "CPU",
        "Mops/s",
        {"workers": 2, "iterations": 1800000},
    ),
    "mem-copy-v1": ("Memory copy", "Memory", "GB/s", {"bytes": 16777216, "copies": 16}),
    "mem-random-v1": (
        "Dependent random access",
        "Memory",
        "Mreads/s",
        {"elements": 262144},
    ),
    "gpu-webgl-v1": (
        "Fragment rendering",
        "GPU",
        "FPS",
        {"width": 640, "height": 360, "frames": 32},
    ),
    "gpu-webgpu-v1": (
        "Compute dispatch",
        "GPU",
        "Mops/s",
        {"elements": 262144, "steps": 128},
    ),
    "storage-opfs-v1": (
        "Temporary file round trip",
        "Storage",
        "MB/s",
        {"bytes": 4194304},
    ),
    "network-down-v1": ("Endpoint download", "Network", "MB/s", {"bytes": 1048576}),
    "network-up-v1": ("Endpoint upload", "Network", "MB/s", {"bytes": 1048576}),
}
CPUS = [
    "AMD Ryzen 7 7800X3D",
    "Intel Core i7-14700K",
    "AMD Ryzen 5 7600X",
    "AMD Ryzen 9 7950X",
    "Intel Core i5-13600K",
    "AMD Ryzen 7 7700X",
]
GPUS = [
    "NVIDIA GeForce RTX 4070",
    "NVIDIA GeForce RTX 4080",
    "AMD Radeon RX 7800 XT",
    "NVIDIA GeForce RTX 4060",
    "AMD Radeon RX 7900 XTX",
]


def seed(db, demo=False):
    for key, (name, cat, unit, params) in SPECS.items():
        if not db.scalar(select(d.versions.c.id).where(d.versions.c.id == key)):
            db.execute(
                d.definitions.insert().values(
                    id=key, name=name, category=cat, unit=unit
                )
            )
            db.execute(
                d.versions.insert().values(
                    id=key,
                    definition_id=key,
                    workload="1.0",
                    scoring="median-v1",
                    parameters=params,
                )
            )
    if not db.scalar(select(d.components.c.id).limit(1)):
        for kind, names in [("CPU", CPUS), ("GPU", GPUS)]:
            for name in names:
                vendor = name.split()[0]
                src = (
                    "https://www.amd.com/en/products.html"
                    if vendor == "AMD"
                    else "https://www.intel.com/content/www/us/en/products/details/processors/core.html"
                    if vendor == "Intel"
                    else "https://www.nvidia.com/en-us/geforce/graphics-cards/"
                )
                sid = d.uid()
                db.execute(
                    d.sources.insert().values(
                        id=sid,
                        name=vendor + " product catalog",
                        url=src,
                        retrieved=d.now(),
                        status="Catalog name only",
                    )
                )
                db.execute(
                    d.components.insert().values(
                        id=canonical([kind, name])[:32],
                        name=name,
                        kind=kind,
                        vendor=vendor,
                        source_id=sid,
                    )
                )
    if demo and os.getenv("APP_ENV", "development") != "development":
        raise ValueError("Demo fixtures require development mode.")
    if not demo or db.scalar(
        select(d.runs.c.id).where(d.runs.c.demo.is_(True)).limit(1)
    ):
        return
    rng = random.Random(2147)
    for n in range(86):
        db.execute(
            d.users.insert().values(
                id=f"fixture-user-{n}",
                username=f"demo_researcher_{n + 1:03}",
                email=f"fixture{n}@example.invalid",
                password_hash="disabled",
                demo=True,
            )
        )
    profiles = []
    for i in range(48):
        f = {
            "category": "Desktop PC",
            "cpu": rng.choices(CPUS, [36, 25, 18, 11, 7, 4])[0],
            "gpu": rng.choices(GPUS, [44, 24, 15, 10, 7])[0],
            "ram": rng.choice(["32 GB", "32 GB", "64 GB", "16 GB"]),
            "os": rng.choice(
                ["Windows 11", "Windows 11", "Fedora Linux", "Ubuntu Linux"]
            ),
            "power": rng.choice(["Balanced", "Performance"]),
            "overclock": "Stock",
            "ram_speed": rng.choice(["5600 MT/s", "6000 MT/s"]),
            "driver": rng.choice(["Example A", "Example B"]),
        }
        profiles.append(f)
    # Every chart and metric is aggregated from these explicitly flagged fixtures.
    today = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    cache = {}
    for day in range(90):
        dt = today - timedelta(days=89 - day)
        for n in range(round(7 + day * 0.29 + rng.uniform(-5, 8))):
            idx = rng.choices(
                range(48), weights=[1 / (1 + i * 0.06) for i in range(48)]
            )[0]
            f = profiles[idx]
            owner = f"fixture-user-{rng.randrange(86)}"
            key = canonical(f)
            if (key, owner) not in cache:
                sid = d.uid()
                cache[key, owner] = sid
                db.execute(
                    d.snapshots.insert().values(
                        id=sid,
                        user_id=owner,
                        config_key=key,
                        fields=f,
                        provenance={k: "User-entered" for k in f},
                    )
                )
            ver = rng.choices(
                ["cpu-int-v1", "gpu-webgl-v1", "mem-copy-v1"], [46, 38, 16]
            )[0]
            base = {"cpu-int-v1": 780, "gpu-webgl-v1": 153, "mem-copy-v1": 22}[ver] * (
                1 + idx / 130
            )
            passes = [round(base * rng.uniform(0.95, 1.05), 2) for _ in range(3)]
            score, spread = summarize(passes)
            rid = d.uid()
            db.execute(
                d.runs.insert().values(
                    id=rid,
                    user_id=owner,
                    snapshot_id=cache[key, owner],
                    version_id=ver,
                    visibility="public",
                    demo=True,
                    environment={
                        "client": "Demonstration fixture",
                        "duration_ms": 3000,
                    },
                    created=(
                        dt
                        + timedelta(seconds=rng.randrange(0, 86400) if day < 89 else 0)
                    ).isoformat(timespec="seconds"),
                )
            )
            db.execute(d.scores.insert().values(run_id=rid, score=score))
            db.execute(
                d.integrity.insert().values(
                    run_id=rid, variation=spread, status="Demonstration", eligible=False
                )
            )
            db.execute(
                d.measurements.insert().values(
                    run_id=rid, passes=passes, unit=SPECS[ver][2]
                )
            )


if __name__ == "__main__":
    import sys

    with Session(d.engine) as db:
        seed(db, "--demo" in sys.argv)
        db.commit()
