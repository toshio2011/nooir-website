#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-/tmp/nooir-hub-reference}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc}"

if [[ ! -d "$hub_root" ]] || [[ "$(git -C "$hub_root" rev-parse HEAD)" != "$expected_commit" ]]; then
  echo "MihonNooir checkout must be at $expected_commit." >&2
  exit 2
fi
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$compiler" "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/PdfReflowLines.kt" \
  "$website_root/tests/parity/PdfReflowGolden.kt" -include-runtime -d "$tmp/pdf-reflow-golden.jar"
java -jar "$tmp/pdf-reflow-golden.jar" > "$website_root/tests/fixtures/hub-pdf-reflow-golden-v1.json"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert len(d["cases"]) == 4; assert d["hubCommit"] == sys.argv[2]' \
  "$website_root/tests/fixtures/hub-pdf-reflow-golden-v1.json" "$expected_commit"
