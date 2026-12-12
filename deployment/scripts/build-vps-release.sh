#!/usr/bin/env bash
set -euo pipefail
if [[ $# -lt 1 || $# -gt 2 || ! $1 =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]]; then
  printf 'Usage: %s RELEASE_TAG [GIT_REF]\n' "$0" >&2
  exit 2
fi
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
cd -- "$repo"
revision=$(git rev-parse --verify --end-of-options "${2:-HEAD}^{commit}")
release=$1
image="sjhn-scheduler:$release"
artifacts=deployment/artifacts
mkdir -p "$artifacts"
exec 9>"$artifacts/.$release.lock"
flock -n 9
destination="$artifacts/$release"
if [[ -e $destination ]] || docker image inspect "$image" >/dev/null 2>&1; then
  printf 'Use a new release tag. %s already exists.\n' "$release" >&2
  exit 1
fi
for tool in docker syft grype; do command -v "$tool" >/dev/null; done
work_dir=$(mktemp -d "$artifacts/.$release.XXXXXXXX")
image_id=
cleanup() {
  if [[ -d $work_dir && -n $image_id && $(docker image inspect --format '{{.Id}}' "$image" 2>/dev/null) == "$image_id" ]]; then
    docker image rm "$image" >/dev/null || true
  fi
  rm -rf -- "$work_dir"
}
trap cleanup EXIT
git archive "$revision:scheduler-app" | docker buildx build --load --platform linux/amd64 \
  --target runner --no-cache-filter patched-base --iidfile "$work_dir/image.id" \
  --build-arg "APP_VERSION=$release" --build-arg "APP_REVISION=$revision" \
  --label "org.opencontainers.image.version=$release" \
  --label "org.opencontainers.image.revision=$revision" -
image_id=$(<"$work_dir/image.id")
docker image tag "$image_id" "$image"
source deployment/scripts/verify-release-image.sh
bash deployment/scripts/scan-image.sh "$image" "$work_dir/runtime"
docker image save "$image" | gzip -1 > "$work_dir/images.tar.gz"
fingerprint=$(image_fingerprint "$image_id")
printf 'Source %s\nRuntime %s %s %s\n' "$revision" "$image" "$image_id" "$fingerprint" > "$work_dir/release.txt"
rm -- "$work_dir/image.id"
(cd -- "$work_dir" && sha256sum -- *.json images.tar.gz release.txt > SHA256SUMS)
mv -T -- "$work_dir" "$destination"
printf 'Release %s\n' "$destination"
