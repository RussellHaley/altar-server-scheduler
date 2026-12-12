#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 3 || ! $1 =~ ^[a-zA-Z0-9.-]+$ ]]; then
  printf 'Usage: %s HOSTNAME [IP_ADDRESS [GIT_REVISION]]\n' "$0" >&2
  exit 2
fi

hostname=$1
address=${2:-}
revision=${3:-}
https_resolution=()
http_resolution=()
if [[ -n $address ]]; then
  https_resolution=(--resolve "$hostname:443:$address")
  http_resolution=(--resolve "$hostname:80:$address")
fi
response=$(mktemp)
trap 'rm -f -- "$response"' EXIT
status=$(curl --silent --show-error --fail --connect-timeout 4 --max-time 10 \
  --retry 10 --retry-all-errors --retry-max-time 90 --retry-delay 4 \
  "${https_resolution[@]}" --output "$response" --write-out '%{http_code}' "https://$hostname/api/health")
if [[ $status != 200 ]]; then
  printf 'Unexpected HTTPS health status for %s: %s\n' "$hostname" "$status" >&2
  exit 1
fi

if [[ -n $revision ]]; then
  python3 - "$response" "$revision" <<'PYTHON'
import json
import sys

with open(sys.argv[1]) as response:
    health = json.load(response)
if health.get("service") != "scheduler" or health.get("revision") != sys.argv[2]:
    sys.exit("Scheduler health response did not match the expected release revision.")
PYTHON
fi

redirect=$(curl --silent --show-error --connect-timeout 4 --max-time 10 \
  "${http_resolution[@]}" --output /dev/null --write-out '%{http_code} %{redirect_url}' "http://$hostname/signin")
if [[ $redirect != "308 https://$hostname/signin" && $redirect != "301 https://$hostname/signin" ]]; then
  printf 'Unexpected HTTP redirect for %s: %s\n' "$hostname" "$redirect" >&2
  exit 1
fi

printf 'PASS %s redirects HTTP to HTTPS and serves health with a trusted certificate.\n' "$hostname"
