#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 || -z $1 || -z $2 || $2 == */ ]]; then
  printf 'Usage: %s IMAGE OUTPUT_PREFIX\n' "$0" >&2
  exit 2
fi
for tool in docker syft grype; do
  if ! command -v "$tool" >/dev/null; then
    printf '%s is required to scan the image.\n' "$tool" >&2
    exit 1
  fi
done

image=$1
output_prefix=$2
image_id=$(docker image inspect --format '{{.Id}}' -- "$image")
output_dir=$(dirname -- "$output_prefix")
mkdir -p -- "$output_dir"
work_dir=$(mktemp -d "$output_dir/.scan.XXXXXXXX")
trap 'rm -f -- "$work_dir/image.cdx.json" "$work_dir/image.syft.json" "$work_dir/report.grype.json"; rmdir -- "$work_dir"' EXIT

# Grype uses the native inventory to retain Go symbol data when available.
SYFT_GOLANG_CAPTURE_SYMBOLS=all syft scan "docker:$image_id" \
  --source-name "$image" --source-version "$image_id" \
  --output "cyclonedx-json@1.6=$work_dir/image.cdx.json" \
  --output "syft-json=$work_dir/image.syft.json"
grype "sbom:$work_dir/image.syft.json" --output json --file "$work_dir/report.grype.json"

mv -- "$work_dir/image.cdx.json" "$output_prefix.cdx.json"
mv -- "$work_dir/report.grype.json" "$output_prefix.grype.json"
printf 'Image %s (%s)\nCycloneDX SBOM %s\nGrype report %s\n' \
  "$image" "$image_id" "$output_prefix.cdx.json" "$output_prefix.grype.json"
