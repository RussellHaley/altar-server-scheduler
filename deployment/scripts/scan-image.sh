#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 2 || $# -gt 3 || -z $1 || -z $2 || $2 == */ || ( $# -eq 3 && $3 != --sbom-only ) ]]; then
  printf 'Usage: %s IMAGE OUTPUT_PREFIX [--sbom-only]\n' "$0" >&2
  exit 2
fi

image=$1
output_prefix=$2
sbom_only=${3:-}
required=(docker syft)
if [[ -z $sbom_only ]]; then required+=(grype); fi
for tool in "${required[@]}"; do
  if ! command -v "$tool" >/dev/null; then
    printf '%s is required for this scan.\n' "$tool" >&2
    exit 1
  fi
done

image_id=$(docker image inspect --format '{{.Id}}' -- "$image")
output_dir=$(dirname -- "$output_prefix")
mkdir -p -- "$output_dir"
work_dir=$(mktemp -d "$output_dir/.scan.XXXXXXXX")
trap 'rm -f -- "$work_dir/image.cdx.json" "$work_dir/image.syft.json" "$work_dir/image.grype.json"; rmdir -- "$work_dir"' EXIT
TMPDIR=$(cd -- "$work_dir" && pwd)
export TMPDIR

outputs=(--output "cyclonedx-json@1.6=$work_dir/image.cdx.json")
if [[ -z $sbom_only ]]; then outputs+=(--output "syft-json=$work_dir/image.syft.json"); fi

SYFT_GOLANG_CAPTURE_SYMBOLS=all syft scan "docker:$image_id" \
  --source-name "$image" --source-version "$image_id" "${outputs[@]}"

if [[ -z $sbom_only ]]; then
  grype "sbom:$work_dir/image.syft.json" --output json --file "$work_dir/image.grype.json"
  mv -- "$work_dir/image.syft.json" "$output_prefix.syft.json"
  mv -- "$work_dir/image.grype.json" "$output_prefix.grype.json"
fi
mv -- "$work_dir/image.cdx.json" "$output_prefix.cdx.json"

printf 'Image %s (%s)\nCycloneDX SBOM %s\n' "$image" "$image_id" "$output_prefix.cdx.json"
if [[ -z $sbom_only ]]; then printf 'Grype report %s\n' "$output_prefix.grype.json"; fi
