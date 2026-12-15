#!/bin/sh
set -eu

: "${PGHOST:=postgres}"
: "${PGPORT:=5432}"
: "${PGUSER:=playground}"
: "${PGDATABASE:=playground_life}"
: "${BACKUP_DIR:=/backups}"

mkdir -p "$BACKUP_DIR"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$BACKUP_DIR/playground-life-$timestamp.dump"
temporary="$output.partial"

echo "Creating PostgreSQL backup: $output"
pg_dump --format=custom --no-owner --no-acl --file="$temporary"
mv "$temporary" "$output"
find "$BACKUP_DIR" -type f -name 'playground-life-*.dump' -mtime +30 -delete
echo "Backup completed: $output"
