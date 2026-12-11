#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 || $2 != *.cdx.json ]]; then
  printf 'Usage: %s IMAGE_TAG OUTPUT.cdx.json\n' "$0" >&2
  exit 2
fi
if ! command -v syft >/dev/null; then
  printf 'Syft is required to generate the release SBOM.\n' >&2
  exit 1
fi

image_tag=$1
sbom_path=$2
app_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../scheduler-app" && pwd)
repo_dir=$(git -C "$app_dir" rev-parse --show-toplevel)
release_version=${image_tag##*:}
source_revision=$(git -C "$repo_dir" rev-parse HEAD)
sbom_dir=$(dirname -- "$sbom_path")
mkdir -p -- "$sbom_dir"
work_dir=$(mktemp -d "$sbom_dir/.sbom.XXXXXXXX")
trap 'rm -f -- "$work_dir/image-id" "$work_dir/release.cdx.json"; rmdir -- "$work_dir"' EXIT

docker buildx build --no-cache-filter patched-base --platform linux/amd64 --target runner --tag "$image_tag" \
  --build-arg "APP_VERSION=$release_version" \
  --label "org.opencontainers.image.version=$release_version" \
  --label "org.opencontainers.image.revision=$source_revision" \
  --iidfile "$work_dir/image-id" "$app_dir"
image_id=$(cat -- "$work_dir/image-id")
syft scan "docker:$image_id" --platform linux/amd64 \
  --source-name "$image_tag" --source-version "$image_id" \
  --output "cyclonedx-json@1.6=$work_dir/release.cdx.json"

mv -- "$work_dir/release.cdx.json" "$sbom_path"
printf 'Image %s (%s)\nCycloneDX SBOM %s\n' "$image_tag" "$image_id" "$sbom_path"
