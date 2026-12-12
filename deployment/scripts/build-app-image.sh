#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || -z $1 ]]; then
  printf 'Usage: %s IMAGE_TAG [DOCKER_BUILD_OPTIONS...]\n' "$0" >&2
  exit 2
fi

image_tag=$1
shift
scripts_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
app_dir=$(cd -- "$scripts_dir/../../scheduler-app" && pwd)
metadata=$(python3 "$scripts_dir/app-build-version.py" "$app_dir")
app_version=${metadata%%$'\n'*}
source_revision=${metadata#*$'\n'}

docker buildx build --platform linux/amd64 --target runner --tag "$image_tag" \
  --build-arg "APP_VERSION=$app_version" \
  --build-arg "APP_REVISION=$source_revision" \
  --label "org.opencontainers.image.version=$app_version" \
  --label "org.opencontainers.image.revision=$source_revision" \
  "$@" "$app_dir"
