# Privacy and consent

| Action | Boundary | Stored information |
| --- | --- | --- |
| Manual entry | User edits a local field | Local configuration and user-entered provenance |
| Scan | Separate local inspection dialog | Exposed platform hints, logical threads, approximate memory, screen, refresh estimate, graphics APIs and WASM support |
| Execute | Approval for the selected suite | Local pass data, version, timing, observed conditions and local configuration |
| Network test | Additional transfer checkbox | Throughput or request timing to the same-origin endpoint |
| Upload | Exact JSON review with optional specification deselection | Private result, immutable snapshot and consent records |
| Share | Explicit unlisted or public sharing approval | Visibility, public display and eligible ranking |
| Analyze | Explicit approval for one private report | Server-side analysis and linked evidence |

Opening the application fetches its interface, fonts, public research records and session state. Browser hardware inspection APIs are called only by the approved scan or workload that needs them. The client does not inspect audio, installed fonts, applications, clipboard, account names, serial numbers, MAC addresses, browsing history or personal files. Graphics workloads use controlled rendering for measurement. They do not hash rendered pixels into an identifier.

Visitors can use manual specifications without permitting a scan. Physical core count, precise installed RAM, VRAM, exact device model and an OS build generally require manual confirmation. The interface separates browser-reported, user-entered, user-confirmed and estimated values. Unknown fields remain absent. Imports are untrusted and receive user-entered provenance until checked.

A browser session includes ordinary transport metadata, including an IP address. API access logging is disabled by the provided launch commands. Throttling uses hashed short-lived request keys. Configure matching safeguards at any upstream proxy, SMTP provider or object-store operator. No advertising SDKs or external font requests are included.

Revocation governs later processing. It leaves existing saved data available for separate deletion. Account deletion cascades through personal records and removes the public avatar and active sessions. Individual result deletion also removes its measurements, score and unused snapshot. The active data export excludes password hashes, authentication secrets and internal challenge records. Local exports can be generated without signing in.

The scheduled maintenance process expires authentication records and prunes reports, notifications and audit events after configurable retention periods. The backup helper defaults to 14 days in an encrypted directory managed by the operator. The operator must also set explicit object-store lifecycle rules, including removal of historical object versions and replicas, and implement deletion replay before restoring a backup to service.

Developers must exclude credentials and personal information from custom display text, filenames and posts. Allowed hardware field keys reduce the input surface but free-form user content still needs moderation. Deployment requires reviewed terms, an accountable operator, a privacy contact, retention choices and a process for rights requests. Canadian privacy and GDPR principles informed the design. Legal review remains outstanding.
