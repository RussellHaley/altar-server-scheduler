#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 || ( $1 != trial && $1 != production ) ]]; then
  printf 'Usage: %s trial|production\n' "$0" >&2
  exit 2
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
compose=(docker compose --env-file ".env.$1" -f "compose.$1.yaml")
"${compose[@]}" config --quiet
hostname=$("${compose[@]}" run --rm --no-deps -T proxy sh -ec '
  caddy adapt --validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
  printf "%s\n" "$SCHEDULER_HOSTNAME"
')

"${compose[@]}" up -d --wait --wait-timeout 120
"${compose[@]}" exec -T proxy caddy reload --config - --adapter caddyfile < Caddyfile
bash scripts/verify-https.sh "$hostname"
