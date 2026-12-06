#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 || ( $1 != trial && $1 != production ) ]]; then
  printf 'Usage: %s trial|production\n' "$0" >&2
  exit 2
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
compose=(docker compose --env-file ".env.$1" -f "compose.$1.yaml")
"${compose[@]}" config --quiet
db_image=$("${compose[@]}" config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["db"]["image"])')
if ! docker image inspect "$db_image" >/dev/null 2>&1; then
  printf 'Required PostgreSQL image is not loaded locally: %s\n' "$db_image" >&2
  printf 'Build and transfer it with scripts/build-postgres-release.sh before deploying.\n' >&2
  exit 1
fi
proxy_image=$("${compose[@]}" config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["proxy"]["image"])')
if ! docker image inspect "$proxy_image" >/dev/null 2>&1; then
  printf 'Required Caddy image is not loaded locally: %s\n' "$proxy_image" >&2
  printf 'Build and transfer it with scripts/build-caddy-release.sh before deploying.\n' >&2
  exit 1
fi
hostname=$("${compose[@]}" run --rm --no-deps -T proxy sh -ec '
  caddy adapt --validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
  printf "%s\n" "$SCHEDULER_HOSTNAME"
')

"${compose[@]}" up -d --wait --wait-timeout 120
"${compose[@]}" exec -T proxy caddy reload --config - --adapter caddyfile < Caddyfile
bash scripts/verify-https.sh "$hostname"
