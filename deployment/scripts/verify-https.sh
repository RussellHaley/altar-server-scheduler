#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 || ! $1 =~ ^[a-zA-Z0-9.-]+$ ]]; then
  printf 'Usage: %s HOSTNAME\n' "$0" >&2
  exit 2
fi

hostname=$1
status=$(curl --silent --show-error --fail --connect-timeout 4 --max-time 10 \
  --retry 10 --retry-all-errors --retry-max-time 90 --retry-delay 4 \
  --output /dev/null --write-out '%{http_code}' "https://$hostname/api/health")
if [[ $status != 200 ]]; then
  printf 'Unexpected HTTPS health status for %s: %s\n' "$hostname" "$status" >&2
  exit 1
fi

redirect=$(curl --silent --show-error --connect-timeout 4 --max-time 10 \
  --output /dev/null --write-out '%{http_code} %{redirect_url}' "http://$hostname/signin")
if [[ $redirect != "308 https://$hostname/signin" && $redirect != "301 https://$hostname/signin" ]]; then
  printf 'Unexpected HTTP redirect for %s: %s\n' "$hostname" "$redirect" >&2
  exit 1
fi

printf 'PASS %s redirects HTTP to HTTPS and serves health with a trusted certificate.\n' "$hostname"
