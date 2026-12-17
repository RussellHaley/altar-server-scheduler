#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 3 || ( $1 != trial && $1 != production ) || ! $2 =~ ^[a-zA-Z0-9.-]+$ ]]; then
  printf 'Usage: %s trial|production HOSTNAME RELEASE_DIRECTORY\n' "$0" >&2
  exit 2
fi
release_dir=$(cd -- "$3" && pwd)
cd -- "${VPS01_DEPLOY_DIRECTORY:-$(dirname -- "${BASH_SOURCE[0]}")/..}"
helpers=${VPS01_DEPLOY_HELPERS:-scripts}
export TRIAL_DB_PASSWORD=unused POSTGRES_PASSWORD=unused ACME_EMAIL=unused
compose=(docker compose -p sjhn-scheduler --env-file ".env.$1" -f "compose.$1.yaml" -f compose.vps.yaml)
: "${SCHEDULER_MIGRATION_URL:?Load the migration URL into the deployment shell}"
lock_file="./.vps-deploy.lock"
lock_fd=${VPS01_DEPLOY_LOCK_FD:-9}
if [[ -n ${VPS01_DEPLOY_LOCK_FD:-} ]]; then
  [[ $lock_fd =~ ^[0-9]+$ && /proc/self/fd/$lock_fd -ef $lock_file ]] || {
    echo "The inherited deployment lock does not match this app." >&2
    exit 1
  }
else
  exec 9>"$lock_file"
fi
flock -n "$lock_fd" || { echo "Another VPS deployment is running." >&2; exit 1; }
"${compose[@]}" config --quiet
(cd -- "$release_dir" && sha256sum --check --status SHA256SUMS) || {
  echo "Release bundle checksum verification failed." >&2
  exit 1
}
image=$("${compose[@]}" config --format json | python3 -c '
import json
import sys
app = json.load(sys.stdin)["services"]["app"]
if app["environment"]["AUTH_URL"] != "https://" + sys.argv[1]:
    sys.exit("Hostname does not match the configured scheduler URL.")
print(app["image"])
' "$2")
bash "$helpers/verify-release-image.sh" "$release_dir/release.txt" Runtime "$image"
revision=$(awk '$1 == "Source" { print $2 }' "$release_dir/release.txt")
[[ $revision =~ ^[a-f0-9]{40}$ ]]
# Keep the owner credential out of the long-running app and off the command line.
DATABASE_URL=$SCHEDULER_MIGRATION_URL "${compose[@]}" run --rm --no-deps -T --pull never \
  -e DATABASE_URL --entrypoint sh app -c \
  'if [ -f scripts/migrate.sh ]; then exec sh scripts/migrate.sh; fi; exec ./node_modules/.bin/prisma migrate deploy'
"${compose[@]}" up -d --no-build --pull never --wait --wait-timeout 120 app
bash "$helpers/verify-https.sh" "$2" 127.0.0.1 "$revision"
