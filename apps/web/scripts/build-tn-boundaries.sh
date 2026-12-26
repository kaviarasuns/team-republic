#!/usr/bin/env bash
set -euo pipefail

COMMIT=7a1c21c2e3f059a19aba1023f64ed7e174462ca4
BASE="https://raw.githubusercontent.com/datameet/maps/${COMMIT}/assembly-constituencies"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/public/maps"
ASSEMBLY="${OUT_DIR}/tn-ac-2008.geojson"
LOK_SABHA="${OUT_DIR}/tn-pc-2008.geojson"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
for ext in shp shx dbf prj; do
  curl -fsSL -o "${work}/India_AC.${ext}" "${BASE}/India_AC.${ext}"
done

mkdir -p "$OUT_DIR"
pnpm dlx mapshaper@0.7.101 "${work}/India_AC.shp" \
  -filter 'ST_NAME === "TAMIL NADU"' \
  -each 'ac = AC_NO, pc = AC_NO === 223 ? 38 : PC_NO' \
  -filter-fields ac,pc \
  -simplify variable interval='Math.sqrt(this.area) * 0.05' keep-shapes \
  -dissolve pc + name=pc \
  -filter-fields ac,pc target=India_AC \
  -o "$ASSEMBLY" format=geojson precision=0.0001 target=India_AC \
  -clean target=pc \
  -sort pc target=pc \
  -o "$LOK_SABHA" format=geojson precision=0.0001 target=pc

check() {
  local file="$1" key="$2" expected="$3" count
  count="$(grep -o "\"${key}\":" "$file" | wc -l)"
  if [ "$count" -ne "$expected" ]; then
    echo "expected ${expected} constituencies in ${file}, wrote ${count}" >&2
    exit 1
  fi
  echo "wrote ${file} ($(wc -c < "$file") bytes, ${count} constituencies)"
}
check "$ASSEMBLY" ac 234
check "$LOK_SABHA" pc 39
