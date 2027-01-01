#!/bin/zsh
# Packs dist/Training Dashboard.app into a disk image with an Applications shortcut to drag onto.
# Usage: packaging/mac.sh Training-Dashboard-Mac-Apple-silicon.dmg
set -euo pipefail
cd "$(dirname "$0")/.."
app="dist/Training Dashboard.app"
stage="build/dmg"
codesign --verify --deep --strict "$app"
rm -rf "$stage" "dist/$1"
mkdir -p "$stage"
ditto "$app" "$stage/Training Dashboard.app"
ln -s /Applications "$stage/Applications"
hdiutil create -quiet -volname "Training Dashboard" -srcfolder "$stage" -fs HFS+ -format UDZO "dist/$1"
ls -lh "dist/$1"
