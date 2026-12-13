# Native integration

The [Windows 11 and Android test apps](../native/apps/README.md) connect to the deployed Community site in the system browser for private profile saves and optional public rankings. The pairing protocol below describes the separate FastAPI reference implementation.

The version 1 REST and JSON contracts are checked in under `schemas/`. Interactive documentation is served at `/api/v1/docs`. All write requests require `X-SuperBench-Client: 1`. Remote integrations use HTTPS. Native clients use a bearer session delivered through explicit account pairing.

## Reference client

```bash
python3 native/reference_client.py --server http://localhost:3000 --configuration superbench-device.json
```

The command accepts a configuration exported from My devices and asks permission to execute a local native Python workload. A second prompt offers pairing. The user chooses optional fields and reviews the complete upload before consent. The command revokes its ephemeral native session on exit. It performs no automatic device scan and stores no token on disk.

## Pairing and upload sequence

1. A signed-in user generates a five-minute pairing code in Settings. `POST /api/v1/link/code` returns it once.
2. The native client sends the code as the `token` field to `POST /api/v1/link/redeem`. Atomic redemption yields an expiring bearer session. A full application should keep credentials in the operating system keychain.
3. Fetch `GET /api/v1/definitions`. Choose a workload implemented with the identical parameters and registered version. The native Python reference workload has a unique ID.
4. Ask for each required permission locally, record measured passes, and keep unknown specifications absent. Do not claim native-reported provenance for user-entered fields.
5. Obtain a one-use upload ticket from `POST /api/v1/benchmark-sessions`. That operation sends no device specifications.
6. Display the complete `Submission` payload and its selected fields. After explicit consent, call `POST /api/v1/runs` with a random `Idempotency-Key`. Retry the same payload and key after an uncertain response.
7. Use `GET /api/v1/runs` and `GET /api/v1/devices` for user-initiated synchronization. Register a reviewed device using `POST /api/v1/devices?upload_consent=true`.
8. Publishing requires its own consent and email verification. `PUT /api/v1/runs/{id}/visibility` accepts private, unlisted or public visibility. Revoke the session with `POST /api/v1/auth/logout`.

The native API accepts versioned measurements and independently derives its own scores. Unsupported benchmark versions return a validation error. Pairing authenticates the account. It does not prove that hardware, a benchmark or an executable is genuine.

Local configuration files use `{"schema_version":1,"configuration":{"fields":{},"provenance":{}}}`. Field names and values are validated at import. Bulk JSON from arbitrary native tools needs a reviewed adapter to the shared schema.

Signed desktop and mobile application bundles, QR-code presentation, gaming workload integrations and native sensor collectors remain outstanding. The reference CLI and JSON contract are available for integration testing.
