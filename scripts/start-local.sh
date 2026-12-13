#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export NEXT_TELEMETRY_DISABLED=1
if [[ ! -d .venv ]]; then python3 -m venv .venv; fi
.venv/bin/pip install -q -r backend/requirements.txt
npm ci
.venv/bin/alembic upgrade head
.venv/bin/python -m backend.seed "$@"
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8100 --no-access-log &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true' EXIT INT TERM
npm run dev
