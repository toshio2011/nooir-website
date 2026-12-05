#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-kotlinc}"

if [[ -z "$hub_root" || ! -d "$hub_root" ]] || ! git -C "$hub_root" rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "Pass a MihonNooir checkout at commit $expected_commit, or set NOOIR_HUB_SOURCE_ROOT." >&2
  exit 2
fi
actual_commit="$(git -C "$hub_root" rev-parse HEAD)"
if [[ "$actual_commit" != "$expected_commit" ]]; then
  echo "Expected MihonNooir $expected_commit; found $actual_commit." >&2
  exit 2
fi
if ! command -v "$compiler" >/dev/null 2>&1; then
  echo "Kotlin compiler not found. Set KOTLINC or add kotlinc to PATH." >&2
  exit 2
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$compiler" \
  "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/XtcCodec.kt" \
  "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/GrayscaleConverter.kt" \
  "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/XtcBookPreview.kt" \
  "$website_root/tests/parity/HubGrayscaleGolden.kt" \
  -include-runtime -d "$tmp/hub-grayscale-golden.jar"
java -jar "$tmp/hub-grayscale-golden.jar" > "$website_root/tests/fixtures/hub-grayscale-golden.json"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert len(d["cases"]) == 12; assert d["hubCommit"] == sys.argv[2]' \
  "$website_root/tests/fixtures/hub-grayscale-golden.json" "$expected_commit"
