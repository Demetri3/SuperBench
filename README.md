# SuperBench

[Run SuperBench](https://demetri3.github.io/SuperBench/) · [Compare devices](https://demetri3.github.io/SuperBench/#rankings) · [Browser source](https://github.com/Demetri3/SuperBench/tree/gh-pages) · [Scoring guide](https://github.com/Demetri3/SuperBench/blob/gh-pages/METHODOLOGY.md)

SuperBench is an open-source browser benchmark for PCs, phones and tablets. Measure CPU, graphics, memory, web responsiveness and compression, explore AI inference and stability, and track changes over time.

## [Browser edition](https://demetri3.github.io/SuperBench/)

| Goal | Where to start |
| --- | --- |
| Get a quick score | **Run benchmark** measures six rates with SB2 on a provisional 10,000-point reference scale. |
| Compare devices | Choose **[SB2 Ranked](https://demetri3.github.io/SuperBench/#benchmarks)** for three consecutive runs. The server recomputes the score from the component medians. Maximum spread above 20% disqualifies publication. |
| Track a change | **[Results](https://demetri3.github.io/SuperBench/#results)** charts comparable runs. Save up to 200 summaries on this browser by choice, or download JSON. |
| Explore real measurements | **[Rankings](https://demetri3.github.io/SuperBench/#rankings)** shows personal bests and separate calibration medians. A [sourced dataset](https://github.com/Demetri3/SuperBench/blob/gh-pages/reference.json) lists 13 Notebookcheck Speedometer 3.0 results in their original units. |

SB1 and Core retain their separate 1,000-point scales. Publishing requires sign-in and explicit approval. Each contributor’s most recent eligible public SB2 Ranked submission in the selected class contributes to calibration. The sample is self-reported and does not change the scoring formula. See the [browser guide](https://github.com/Demetri3/SuperBench/blob/gh-pages/README.md) for the full workflow.

The public interface is generated with Next.js under [gh-pages/web](https://github.com/Demetri3/SuperBench/tree/gh-pages/web). Its [Community service](https://superbench-community.shinygrain16.chatgpt.site) handles public rankings. The setup below covers the separate research application on this branch.

## Research application

SuperBench is a hardware research workspace for discovering how configuration choices affect measured performance. Browse comparable systems, run versioned benchmarks in your browser, and investigate differences associated with operating systems, drivers, and power profiles. Visitors can browse public research and measure their own hardware locally without an account.

**Research application status.** This branch is a development MVP. Interactive demos use clearly labeled synthetic data. Public launch requirements are tracked in [Implementation status](docs/STATUS.md).

## What you can do

| Area | What SuperBench provides |
| --- | --- |
| Configuration discovery | Find exact catalog-component matches or weighted similar matches. Inspect median throughput, dispersion, contributor counts, and source records. |
| System comparisons | Compare two to four compatible configurations, share the selection by URL, and export it as JSON. |
| Device profiles | Enter specifications manually or approve a local browser scan. Inspect and correct each field and its provenance. Import or export a versioned configuration JSON file. |
| Browser benchmarks | Run CPU, memory, graphics, and optional storage or network workloads with warm-up, repeated passes, and cancellation. |
| Accounts and sharing | Review upload payloads, save private submissions, and explicitly approve unlisted or public sharing after email verification. |
| Community research | Browse public profiles, compatible-workload leaderboards, and discussions. Inspect driver and OS associations or request a statistical advisor report for a saved result. |
| Privacy controls | Review consent, export local or account data, change result visibility, and delete saved records or your account. |

## Quick start

Install **Node.js 24**, **Python 3.12 with venv**, and a current browser. The helper uses Bash, available on macOS, Linux, and Windows through WSL.

```bash
git clone https://github.com/Demetri3/SuperBench.git
cd SuperBench
./scripts/start-local.sh --demo
```

Open [SuperBench locally](http://localhost:3000). The script creates a Python virtual environment, installs locked dependencies, applies database migrations, seeds workload definitions, and runs Next.js on port **3000** and FastAPI on loopback port **8100**. Stop both services with **Ctrl+C**.

The optional `--demo` flag loads deterministic synthetic examples into a separate dataset. Switch between **Demo dataset** and **Community data** in the top bar. Demo records are excluded from competitive rankings. Omit the flag for a fresh community-only installation. Existing local demo records remain available after restarting.

### Run with Docker Compose

Install Docker with Compose v2. Copy `.env.example` to `.env` and replace `POSTGRES_PASSWORD` and `RATE_LIMIT_SALT` with distinct random values. For synthetic examples, set `SEED_DEMO=true` in the development environment.

```bash
docker compose up --build -d
docker compose ps
```

The web app is available on [localhost:3000](http://localhost:3000). Compose provisions PostgreSQL, Redis, a migration service, the API, Next.js, and a maintenance worker. See [Deployment and recovery](docs/DEPLOYMENT.md) for HTTPS, secrets, SMTP, object storage, and backup procedures.

### Verify an account locally

The development API delivers verification and recovery messages as restricted `.eml` files under `.local/mailbox`. Create an account, open the verification message, and enter its code in **Settings**. In Compose, the mailbox is under `/data/mailbox` inside the API container. A deployed service uses SMTP. A fresh installation has no administrator and no default credentials.

## First research workflow

1. Open **Discover configurations** and choose a workload. Select catalog components for exact matching or switch to weighted similarity to see which fields contributed to each match.
2. Open a configuration to inspect its evidence. Choose **Compare this configuration** and add up to three more systems using the same workload. Export the comparison from the results view.
3. In **My devices**, enter specifications manually or choose **Scan My Device**. Review or clear estimated and browser-reported fields. The scan stays local until you approve an upload.
4. Open **Run benchmark**, choose a suite, and approve execution. Keep the tab visible and close background workloads for more consistent measurements. Hiding the tab or canceling stops the run. Completed local measurements appear in **Benchmark history**.
5. To sync a result, sign in and choose **Review upload**. Review the exact payload and deselect optional specifications. The submission starts private. In **Benchmark history**, separately approve public or unlisted sharing. Anyone with an unlisted link can view it.
6. Use **Privacy center** to review permissions, export your records, or delete them. Use **Performance advisor** to request a report based on comparable public measurements.

Browser results describe the browser environment. Compare compatible workload versions and review variance, sample sizes, and test conditions. Observational differences can reflect cooling, tuning, or background activity. See [Benchmark methodology](docs/METHODOLOGY.md) and [Browser support](docs/BROWSERS.md).

## API and native integration

The versioned REST API is under `/api/v1`. With SuperBench running, open [interactive API documentation](http://localhost:3000/api/v1/docs) or inspect the checked-in [OpenAPI contract](schemas/openapi.json) and [JSON schemas](schemas/).

The Python reference client demonstrates local native measurement, account pairing, and an optional reviewed private upload.

```bash
python3 native/reference_client.py --server http://localhost:3000
```

Pass `--configuration path/to/device.json` to use a profile exported from **My devices**. Windows 11 x64 and Android test apps use local device scans, browser workloads and the separate SuperBench Community account service. See [build instructions and usage](native/apps/README.md). See the [native integration guide](docs/NATIVE.md).

## Source map

| Location | Purpose |
| --- | --- |
| `app/`, `src/` | Next.js interface, discovery, charts, consent screens, and account flows |
| `public/bench-worker.js`, `bench/` | Isolated benchmark workloads and reproducible WebAssembly source |
| `backend/` | FastAPI, authorization, scoring, research queries, and maintenance |
| `backend/migrations/` | Alembic schema history |
| `backend/seed.py` | Workload catalog and opt-in synthetic fixtures |
| `native/`, `schemas/` | Reference client and API data contracts |
| `shared/` | Design tokens used by the web app |
| `tests/`, `.github/workflows/` | API and browser tests and continuous integration |

## Development checks

```bash
.venv/bin/python -m pytest -q tests/test_api.py
npm run typecheck
npm run build
npm run build:wasm
.venv/bin/python -m scripts.contracts
```

Run Playwright against a running development instance with demo data.

```bash
npx playwright install chromium
npm run test:e2e
```

Set `CHROMIUM_PATH` if you use a system Chromium executable. The API tests use an isolated database and synthetic accounts.

## Further reading

- [Architecture and data model](docs/ARCHITECTURE.md)
- [Privacy and consent](docs/PRIVACY.md)
- [Security threat model](docs/SECURITY.md)
- [Implementation status and remaining work](docs/STATUS.md)

## Copyright and third-party notices

Copyright © 2026 ([@Demetri3](https://github.com/Demetri3)). The original SuperBench project is licensed under the [GNU General Public License, version 3](LICENSE).

Third-party components retain their respective licenses and notices. The bundled Swagger UI distribution includes its [Apache 2.0 license](public/api-docs/LICENSE) and [copyright notices](public/api-docs/NOTICE). Hardware and software product names identify the products being compared. Their trademarks belong to their respective owners.
