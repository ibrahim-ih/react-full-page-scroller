#!/usr/bin/env bash
set -euo pipefail

node <<'NODE'
const version = require('./package.json').version
if (!/^\d+\.\d+\.\d+$/.test(version) || process.env.RELEASE_TAG !== version) {
  throw new Error('Release tag must match the stable package version')
}
NODE

if [[ "$(git rev-parse HEAD)" != "$(git rev-parse "refs/tags/$RELEASE_TAG^{commit}")" ]]; then
  echo 'Release tag does not point to the checked-out commit' >&2
  exit 1
fi

if ! git merge-base --is-ancestor HEAD refs/remotes/origin/master; then
  echo 'Release commit is not in master history' >&2
  exit 1
fi
