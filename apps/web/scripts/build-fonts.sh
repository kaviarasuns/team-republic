#!/usr/bin/env bash
set -euo pipefail

COMMIT=8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5
BASE="https://raw.githubusercontent.com/google/fonts/${COMMIT}/ofl/notosanstamil"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/src/fonts"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fsSL -o "${work}/full.ttf" "${BASE}/NotoSansTamil%5Bwdth%2Cwght%5D.ttf"

mkdir -p "$OUT_DIR"
curl -fsSL -o "${OUT_DIR}/OFL.txt" "${BASE}/OFL.txt"

fonttools() {
  uvx --from 'fonttools[woff]==4.60.1' fonttools "$@"
}
fonttools varLib.instancer "${work}/full.ttf" wdth=100 wght=400:700 -o "${work}/font.ttf"

subset() {
  fonttools subset "${work}/font.ttf" --unicodes="$2" --layout-features='*' --no-hinting --name-IDs=0,1,2,3,4,5,6,13,14 \
    --flavor=woff2 --output-file="${OUT_DIR}/$1"
}
subset noto-sans-tamil.woff2 'U+0964-0965,U+0B82-0BFA,U+200C-200D,U+25CC'
subset noto-sans-latin.woff2 'U+0020-007E,U+00A0-00FF,U+2010-2027,U+20B9,U+2190-2193,U+2212'
ls -l "$OUT_DIR"
