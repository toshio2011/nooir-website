#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-kotlinc}"
upstream_source="overlay/app/src/main/java/dev/nooir/bridge/PngLosslessRepack.kt"

if [[ -z "$hub_root" || ! -d "$hub_root" ]] || ! git -C "$hub_root" rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "Pass a MihonNooir checkout at commit $expected_commit, or set NOOIR_HUB_SOURCE_ROOT." >&2
  exit 2
fi
actual_commit="$(git -C "$hub_root" rev-parse HEAD)"
if [[ "$actual_commit" != "$expected_commit" ]]; then
  echo "Expected MihonNooir $expected_commit; found $actual_commit." >&2
  exit 2
fi
if ! git -C "$hub_root" diff --quiet HEAD -- "$upstream_source" || ! git -C "$hub_root" diff --cached --quiet HEAD -- "$upstream_source"; then
  echo "The pinned Hub PNG repacker has local modifications; refusing to generate a golden." >&2
  exit 2
fi
if ! command -v "$compiler" >/dev/null 2>&1; then
  echo "Kotlin compiler not found. Set KOTLINC or add kotlinc to PATH." >&2
  exit 2
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$compiler" \
  "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/PngLosslessRepack.kt" \
  "$website_root/tests/parity/HubPngRepackGolden.kt" \
  -include-runtime -d "$tmp/hub-png-repack-golden.jar"
java -jar "$tmp/hub-png-repack-golden.jar" "$website_root/tests/fixtures/hub-png-repack-source-v1.png" > "$website_root/tests/fixtures/hub-png-repack-golden-v1.json"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert d["hubCommit"] == sys.argv[2] and d["optimized"] and d["changed"] and d["idatChunks"] == 1 and all(d["rejects"].values())' \
  "$website_root/tests/fixtures/hub-png-repack-golden-v1.json" "$expected_commit"
