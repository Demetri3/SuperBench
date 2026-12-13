# Deployment and recovery

## Local workstation

Run `./scripts/start-local.sh --demo` from the source directory. Python 3.12 and Node.js 24 are supported. The local API binds to loopback port 8100. Next.js exposes port 3000. The optional demo argument is for development. For a production-style frontend build, run `npm run build` then `npm start` while the API is running.

## Docker Compose

1. Copy `.env.example` to `.env` and restrict its permissions. Generate separate random alphanumeric values for `POSTGRES_PASSWORD` and `RATE_LIMIT_SALT`. Keep secrets outside version control.
2. Set `SEED_DEMO=true` only for an isolated development deployment that needs sample records. The default is false.
3. Run `docker compose up --build -d`. The migration service upgrades the database before starting the API and maintenance worker.
4. Check `docker compose ps`, `http://localhost:3000/api/v1/status` and `http://localhost:3000/api/v1/docs`. The database and Redis are reachable only on the Compose network.
5. Run `docker compose logs --tail 40 migrate` to diagnose a migration failure. The API disables ordinary access logging. Restrict operational log access and retention.

The web build embeds `API_INTERNAL_URL=http://api:8100`. The browser uses relative same-origin URLs. `WEB_PORT` controls the loopback host binding. Do not put database, storage or SMTP credentials into public Next.js variables.

## HTTPS deployment

Configure DNS and set `SUPERBENCH_DOMAIN` to the service hostname. Set `APP_ENV=production`, `SECURE_COOKIES=true`, `SEED_DEMO=false` and a verified SMTP sender. Configure the provider's relay credentials and STARTTLS requirements. Run `docker compose --profile https up --build -d` with ports 80 and 443 available. Caddy stores its certificate state in a dedicated volume.

Development mail uses the private application data volume. Production requires SMTP and does not enable the development mailbox. Configure S3-compatible credentials, endpoint and a private bucket for image storage, or mount a persistent application data volume. Use scoped IAM permissions, server-side encryption, an explicit lifecycle policy and tested object deletion.

For public deployment, set a trusted proxy chain, shared write throttling and edge limits for expensive public analytics reads. Apply database resource limits and connection-pool sizing after load testing. Redis currently holds only transient counters. The worker recomputes thresholded aggregate advisories and expires records at `MAINTENANCE_SECONDS` intervals.

## Administrator bootstrap

Create and verify a real operator account. From an authenticated database administration session, promote only the intended normalized username with a parameterized update to `users.role`. The HTTP registration API cannot grant privileges. Use a separate daily member account. The administrative dashboard lists reports. Catalog review and duplicate merging are exposed in the administrator-only API contract.

## Backups and retention

Use a separate least-privilege backup identity and an encrypted, access-controlled destination. Run `scripts/backup.sh` with `DATABASE_URL` in libpq URI format, `BACKUP_DIR` and the required retention period. The helper validates the dump listing before publishing the backup file. Schedule encrypted off-host replication and volume or object-store backups independently.

Restore into a new database and isolated network. Inspect the backup listing, run `pg_restore --exit-on-error --single-transaction --no-owner --dbname NEW_DATABASE DUMPFILE`, and run `alembic upgrade head`. Reconcile deletions, invalidate restored sessions and pairing challenges, verify object removal and run the private/public access tests before switching traffic. Keep original deployments available until the restore has been validated.

Daily backup creation, encryption keys, offsite replication, deletion replay, actual retention enforcement for remote backups and disaster-recovery drills are operator responsibilities. The local SQLite file is intended for development.

## Continuous integration

The repository workflow runs API and migration tests, checks generated schemas and WebAssembly output, builds the frontend, executes browser tests and scans dependency advisories. Pushing the repository to a GitHub project enables the workflow once Actions is authorized. Deployment to a live public domain is an explicit operator action.

## Architecture review before launch

Review the outstanding items in [implementation status](STATUS.md), run the security and privacy reviews, validate the deployment's email and object-storage services, and test the retention and recovery process with synthetic records.
