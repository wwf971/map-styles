#!/bin/sh
# Create a clean, service-free static build. The account product and gh-pages stay separate.
set -eu
repo=$(cd "$(dirname "$0")/.." && pwd)
frontend="${REACT_DOC_DIR:-$repo/../../react-doc}/main/frontend"
out=${1:?Give a new output directory}
case "$out" in /*) ;; *) out="$PWD/$out" ;; esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/packages"
ln -s "$repo" "$tmp/packages/map-styles"
cd "$frontend"
node --import tsx --import ./src/lib/node-test-register.js "$repo/script-page/product-page.mjs" \
    --out "$tmp/map-styles" --package-dir "$tmp/packages" --react-doc "$frontend/../.." --public
node cli/doc-cli.js build "$tmp/map-styles" --out "$out" --package-dir "$tmp/packages"
