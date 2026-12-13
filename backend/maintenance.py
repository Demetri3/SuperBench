"""One-shot retention and matched-hardware advisory worker. Schedule through cron or Compose."""

import os, time
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import select
from . import db as d
from .research import intelligence


def maintain():
    with Session(d.engine) as db:
        for t in [d.challenges, d.sessions, d.tickets]:
            db.execute(t.delete().where(t.c.expires < time.time()))
        for t, var, default in [
            (d.audit, "AUDIT_RETENTION_DAYS", 90),
            (d.notifications, "NOTIFICATION_RETENTION_DAYS", 90),
            (d.analysis, "REPORT_RETENTION_DAYS", 90),
        ]:
            days = max(1, int(os.getenv(var, default)))
            db.execute(
                t.delete().where(
                    t.c.created
                    < (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
                )
            )
        # Store aggregate snapshots only. No personally identifying input is sent externally.
        db.execute(d.advisories.delete())
        for dim in ["os", "driver", "updates", "bios", "kernel"]:
            result = intelligence(dim, "community", "cpu-int-v1", db)
            for cohort in result["items"]:
                variants = [v for v in cohort["variants"] if v["users"] >= 5]
                if len(variants) < 2:
                    continue
                db.execute(
                    d.advisories.insert().values(
                        title="Observed " + dim + " association",
                        analysis={
                            "hardware": cohort["hardware"],
                            "variants": [
                                {k: v for k, v in x.items() if k != "record"}
                                for x in variants
                            ],
                            "latest": cohort["latest"],
                        },
                    )
                )
                fingerprint = " · " + dim + " · " + cohort["latest"][:10]
                name = cohort["hardware"][0] + " / " + cohort["hardware"][1]
                message = "Updated comparative evidence for " + name + fingerprint
                for profile in db.execute(
                    select(d.devices.c.user_id, d.configs.c.fields).join(d.configs)
                ).mappings():
                    f = profile["fields"].get("fields", {})
                    owner = profile["user_id"]
                    if [f.get(k) for k in ["cpu", "gpu", "ram", "category"]] != list(
                        cohort["hardware"]
                    ):
                        continue
                    allowed = db.scalar(
                        select(d.consents.c.granted)
                        .where(
                            d.consents.c.user_id == owner,
                            d.consents.c.stage == "alerts",
                        )
                        .order_by(d.consents.c.created.desc())
                        .limit(1)
                    )
                    if allowed and not db.scalar(
                        select(d.notifications.c.id)
                        .where(
                            d.notifications.c.user_id == owner,
                            d.notifications.c.message == message,
                        )
                        .limit(1)
                    ):
                        db.execute(
                            d.notifications.insert().values(
                                user_id=owner, message=message
                            )
                        )
        db.commit()


if __name__ == "__main__":
    import sys

    while True:
        maintain()
        if "--loop" not in sys.argv:
            break
        time.sleep(max(60, int(os.getenv("MAINTENANCE_SECONDS", 3600))))
