#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-/tmp/nooir-hub-reference}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc}"
hub_bridge="$hub_root/overlay/app/src/main/java/dev/nooir/bridge"

if [[ ! -d "$hub_root" ]] || [[ "$(git -C "$hub_root" rev-parse HEAD)" != "$expected_commit" ]]; then
  echo "MihonNooir checkout must be at $expected_commit." >&2
  exit 2
fi
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$compiler" "$hub_bridge/ReflowEpubWriter.kt" "$hub_bridge/NooirEpubCssRules.kt" \
  "$website_root/tests/parity/ReflowEpubWriterGolden.kt" -include-runtime -d "$tmp/reflow-epub-golden.jar"
java -jar "$tmp/reflow-epub-golden.jar" > "$website_root/tests/fixtures/hub-reflow-epub-golden-v1.json"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert d["hubCommit"] == sys.argv[2] and [(c["format"],c["scenario"]) for c in d["cases"]] == [(f,s) for f in ("EPUB2","EPUB3") for s in ("baseline","unicode-sections")]' \
  "$website_root/tests/fixtures/hub-reflow-epub-golden-v1.json" "$expected_commit"
