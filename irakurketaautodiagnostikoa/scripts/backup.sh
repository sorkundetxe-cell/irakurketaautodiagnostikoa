#!/usr/bin/env bash
# Datu-basearen babeskopia (pg_dump formatu konprimatua). Egunero exekutatu (cron edo hosting-aren tresna).
# Erabilera: DATABASE_URL=... BACKUP_DIR=/bide/seguru bash scripts/backup.sh
# Leheneratzeko: pg_restore --clean --if-exists -d "$DATABASE_URL" fitxategia.dump
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL falta da}"
DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"
mkdir -p "$DIR"
FILE="$DIR/irakurketa-$(date +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > "$FILE"
echo "Babeskopia: $FILE ($(du -h "$FILE" | cut -f1))"
find "$DIR" -name 'irakurketa-*.dump' -mtime +"$KEEP_DAYS" -delete
