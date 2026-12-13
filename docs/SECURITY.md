# Threat model and operational boundaries

The application handles anonymous research browsing, untrusted measurements, private account records, public posts, local storage and native clients. The browser and native clients are outside the server trust boundary.

| Surface | Controls implemented | Remaining work |
| --- | --- | --- |
| Authentication | Argon2id, normalized reserved usernames, database uniqueness, digest-only tokens, email verification and recovery, credential-reset session revocation | OIDC, phishing-resistant factors, production SMTP review and identity recovery drills |
| Web sessions | HttpOnly, SameSite=Lax, configurable Secure cookies, seven-day expiry and logout | Operator-managed TLS, trusted proxy policy and runtime secret rotation |
| Request forgery | Required custom write header, cross-site fetch rejection, same-origin API and no permissive CORS | Origin/proxy review at the deployed ingress |
| Private record access | Owner-scoped reads and writes, explicit unlisted access, public-only discovery and profile queries, private-by-default inserts | Independent authorization review across new endpoints |
| Avatar uploads | Small bounded body, content decoding, dimension and pixel limits, JPEG re-encoding, metadata removal, random-free opaque storage keys, nosniff | Object lifecycle controls and optional isolated malware scanning |
| API abuse | Size validation before parse, parameterized SQL, write throttling, query limits, expiring tokens and idempotent upload keys | Load testing, broad read-side edge limits, anti-sybil measures and stronger fraud review |
| Score manipulation | Server formula, compatible versions, eligibility limits, private publication gate, one best entry per user and deterministic ties | Attestation and statistical anomaly investigation for adversarial submissions |
| Social content | Escaped React text, limited lengths, verified posting, blocking, social restrictions, reports and role-checked moderation | Scaled moderation tooling, abuse appeals and production staffing |
| AI and research | Local deterministic computation, no external LLM call, per-report approval, thresholded cohorts, no instructions from user text | Validate models before adding predictions or cloud providers |
| Dependencies | Exact package resolutions, CI auditing, bundled front-end assets and restrictive resource origins | Routine releases, SBOM signing, independent review of deployment and supply chain |
| Recovery | Transactional writes, migrations, PostgreSQL backups, configurable retention and a documented restore drill | Operator-managed encryption, offsite replication and deletion replay exercises |

An upload ticket belongs to one user, expires in fifteen minutes and is consumed transactionally. Reusing a request key with a different body produces a conflict. Private records have opaque random identifiers and all private operations also check ownership. Administrative permissions come from stored roles. Registration cannot set a role.

The UI's Content Security Policy restricts resources to the application origin, permits required Next.js inline bootstrapping and allows compiled WebAssembly. Inline style support serves chart layout. A per-request nonce migration and independent CSP review remain launch work. Frontend configuration contains no SMTP, database, S3 or session credentials.

A trusted deployment must sanitize proxy forwarding headers and apply shared limits before requests reach multiple application instances. Compose supplies Redis and a shared rate-limit salt. The small local development server uses process-local counters.

Review public exports carefully. Public benchmark descriptions and user-provided hardware values can contain identifying information even if prohibited keys are blocked. Commercial exports are disabled. Profiling and benchmarking code never modifies system settings, fans, clocks or voltage.
