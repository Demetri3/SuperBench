#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${DATABASE_URL:?Provide a libpq PostgreSQL connection URI}"
: "${BACKUP_DIR:?Provide an encrypted, access-controlled backup directory}"
mkdir -p "$BACKUP_DIR"
backup_name="superbench-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --file="$BACKUP_DIR/$backup_name.tmp" "$DATABASE_URL"
pg_restore --list "$BACKUP_DIR/$backup_name.tmp" > /dev/null
mv "$BACKUP_DIR/$backup_name.tmp" "$BACKUP_DIR/$backup_name"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'superbench-*.dump' -mtime "+${BACKUP_RETENTION_DAYS:-14}" -delete
