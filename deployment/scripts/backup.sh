#!/usr/bin/env bash
# Local database dump only. Copy off-server separately; no automatic deletions.
set -euo pipefail
umask 077
deployment_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
backup_dir="${1:-$deployment_dir/backups}"
mkdir -p -- "$backup_dir"
backup_path="$backup_dir/scheduler-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
temporary_path="$backup_path.partial"
trap 'rm -f -- "$temporary_path"' EXIT
docker compose --env-file "$deployment_dir/.env.production" \
  -f "$deployment_dir/compose.production.yaml" exec -T db \
  pg_dump -U scheduler -d scheduler --format=custom --no-owner --no-acl > "$temporary_path"
test -s "$temporary_path"
mv -- "$temporary_path" "$backup_path"
printf '%s\n' "$backup_path"
