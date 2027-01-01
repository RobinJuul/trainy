#!/bin/zsh
# Packs dist/Trainy.app into a disk image with an Applications shortcut to drag onto.
# Usage: packaging/mac.sh Trainy-Mac-Apple-silicon.dmg
set -euo pipefail
cd "$(dirname "$0")/.."
app="dist/Trainy.app"
stage="build/dmg"
codesign --verify --deep --strict "$app"
rm -rf "$stage" "dist/$1"
mkdir -p "$stage"
ditto "$app" "$stage/Trainy.app"
ln -s /Applications "$stage/Applications"
hdiutil create -quiet -volname "Trainy" -srcfolder "$stage" -fs HFS+ -format UDZO "dist/$1"
ls -lh "dist/$1"
