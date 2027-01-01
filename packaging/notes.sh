#!/bin/bash
# Writes the release notes for a tag, from CHANGELOG.md: packaging/notes.sh v0.2.0-rc.1
# A release gets its whole section. A candidate also says what is new since the tag before it.
set -euo pipefail
cd "$(dirname "$0")/.."
tag=$1; version=${tag#v}; release=${version%-rc.*}
section=$(awk -v v="$release" '/^## \[/ { found = index($0, "[" v "]") > 0; next } found' CHANGELOG.md)
[[ -n "$section" ]] || { echo "::error::No CHANGELOG.md section for $release" >&2; exit 1; }
if [[ "$version" == *-rc.* ]]; then
  before=$(git describe --tags --abbrev=0 --match 'v*' "$tag^")
  echo "A release candidate of Trainy $release, for testing. For everyday use, take the [latest release](https://github.com/RobinJuul/trainy/releases/latest)."
  printf '\n### New since %s\n\n' "${before#v}"
  git log --no-merges --format='- %s' "$before..$tag"
  printf '\n### Everything in %s so far\n' "$release"
elif grep -q "^## \[$release\] - unreleased" CHANGELOG.md; then
  echo "::error::CHANGELOG.md still says $release is unreleased. Put the date there first." >&2; exit 1
fi
echo "$section"
