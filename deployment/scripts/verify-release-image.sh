#!/usr/bin/env bash
set -euo pipefail

image_fingerprint() {
  # Docker's image ID can differ by storage backend for the same loaded image.
  local format='{{.Os}}/{{.Architecture}} {{json .RootFS.Layers}}'
  format+=' {{json .Config.Entrypoint}} {{json .Config.Cmd}} {{json .Config.Env}}'
  format+=' {{json .Config.User}} {{json .Config.WorkingDir}} {{json .Config.Labels}}'
  docker image inspect --format "$format" -- "$1" | sha256sum | cut -d ' ' -f 1
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  if [[ $# != 3 || ! -r $1 ]]; then
    echo "Usage: $0 MANIFEST ROLE IMAGE" >&2
    exit 2
  fi
  expected=$(awk -v role="$2" -v image="$3" '$1 == role && $2 == image { print $4 }' "$1")
  if [[ ! $expected =~ ^[a-f0-9]{64}$ || $(image_fingerprint "$3") != "$expected" ]]; then
    printf 'Image %s does not match the reviewed %s release.\n' "$3" "$2" >&2
    exit 1
  fi
fi
