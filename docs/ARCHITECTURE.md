# Architecture and implementation phases

## Runtime

```mermaid
flowchart LR
    Web[Next.js browser workspace] -->|Consented local measurement| Worker[Dedicated workers and WASM]
    Worker --> Local[Browser local storage]
    Web -->|Reviewed submissions| API[FastAPI v1]
    Native[Native reference client] -->|One-time pairing and bearer session| API
    API --> DB[(PostgreSQL)]
    API --> Redis[(Short-lived rate counters)]
    API --> Images[Private object store]
    API --> Mail[SMTP]
    Tasks[Maintenance worker] --> DB
    DB --> Stats[Matched cohorts and medians]
    Stats --> Web
```

Next.js serves a locally bundled interface and fonts. Its same-origin rewrite routes `/api/v1` to the Python service. TanStack Query caches application reads in browser memory. The chart bundle loads on demand. API responses specify `no-store` to keep private records out of shared HTTP caches. Public data is re-read after mutations.

SQLAlchemy Core provides parameterized queries, declarative schema metadata and transactions. SQLite supports a low-overhead local setup. Compose runs PostgreSQL and an independent maintenance process. Redis rate counters use short expirations. Development can run one API process with in-memory counters.

## Data relationships

```mermaid
erDiagram
    USERS ||--o| USER_PROFILES : owns
    USERS ||--o{ USER_SESSIONS : authorizes
    USERS ||--o{ DEVICES : registers
    DEVICES ||--o{ DEVICE_CONFIGURATIONS : contains
    DEVICE_CONFIGURATIONS ||--o{ DEVICE_COMPONENTS : includes
    HARDWARE_COMPONENTS ||--o{ DEVICE_COMPONENTS : identifies
    DATA_SOURCES ||--o{ HARDWARE_COMPONENTS : documents
    USERS ||--o{ CONFIGURATION_SNAPSHOTS : submits
    CONFIGURATION_SNAPSHOTS ||--o{ BENCHMARK_RUNS : describes
    USERS ||--o{ BENCHMARK_RUNS : owns
    BENCHMARK_DEFINITIONS ||--o{ BENCHMARK_VERSIONS : versions
    BENCHMARK_VERSIONS ||--o{ BENCHMARK_RUNS : governs
    BENCHMARK_RUNS ||--|| BENCHMARK_MEASUREMENTS : records
    BENCHMARK_RUNS ||--|| BENCHMARK_SCORES : derives
    BENCHMARK_RUNS ||--|| INTEGRITY_ASSESSMENTS : assesses
    BENCHMARK_RUNS ||--o{ COMMENTS : discusses
    USERS ||--o{ CONSENT_RECORDS : grants
    USERS ||--o{ AI_ANALYSIS_REPORTS : requests
    COMMENTS ||--o{ REPORTS : receives
```

The migration includes identities, profiles, sessions, pairing challenges, devices, configurations, normalized components and software catalog tables, benchmark versions, tickets, measurements, calculated scores, assessments, permissions, images, follows, blocks, discussions, likes, bookmarks, notifications, reports, moderation records, data sources, analysis and audit records.

Every uploaded run receives a fresh snapshot. The server writes its fields and provenance in the same transaction as measurements and scores. A canonical content hash groups equivalent complete configurations across owners. Changing a device never rewrites past measurements. Component matching resolves catalog names and aliases to normalized identifiers. Custom values can be reviewed through the catalog API.

Raw measurements retain their units. Rankings are calculated from authorized public records on the server. A materialized leaderboard table is reserved for a future scale-out path. The live implementation derives rankings directly, allowing visibility changes to take effect immediately.

## Decisions

- The shared schema allows unknown fields to be omitted. A fixed key allowlist limits collection. Name-only hardware references avoid attaching unverified technical specifications.
- Browser detection and workloads reside behind distinct user actions. A disposable worker isolates execution from React rendering. Termination and page visibility changes stop measurement.
- The CPU integer WebAssembly kernel uses checked-in WebAssembly text and a reproducible compiler script. The choice removes a Rust toolchain dependency for this edition.
- Stable sample medians and deterministic bootstrap intervals support research interpretation. Free text never enters a model prompt. External LLM integrations remain disabled.
- Avatars are decoded, bounded, stripped of metadata and re-encoded as JPEG. The API serves bytes through an authorization-independent public profile image route. Storage buckets can remain private.
- Direct credentials use Argon2id and opaque expiring, revocable sessions. Authentication and recovery tokens are stored as digests. Native pairing uses a short-lived, transactionally consumed code.
- Premium functionality has no active code path or billing integration. Competitive scores and placement have no commercial input.

## Phases

| Phase | Implemented execution path |
| --- | --- |
| Foundation | Migrations, typed contracts, responsive design tokens, accounts, session lifecycle |
| Devices | Manual catalog selection, local scanning, source labels, editable fields, JSON exchange |
| Measurement | Worker lifecycle, fixed workloads, warm-up, repeated passes, cancellation and local history |
| Research | Reviewed uploads, immutable snapshots, discovery, cohort comparison, exports |
| Community | Public profiles, visibility, per-user rankings, following, comments, reporting and moderation |
| Native integration | Versioned API, one-time pairing, distinct native benchmark definition and reference client |
| Analytics | Observational dashboards, opt-in private analysis, independent-contributor statistics |
| Hardening | Validation, consent tests, access controls, CI, backups and deployment configuration |

Large public aggregates currently use bounded output with in-process grouping. High-volume operation requires load testing, indexed aggregate queries, cursor tokens tied to stable sort keys and materialization with an explicit privacy invalidation strategy.
