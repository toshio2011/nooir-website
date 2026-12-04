#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc}"

if [[ -z "$hub_root" || ! -d "$hub_root" ]] || ! git -C "$hub_root" rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "Pass a MihonNooir checkout at commit $expected_commit, or set NOOIR_HUB_SOURCE_ROOT." >&2
  exit 2
fi
actual_commit="$(git -C "$hub_root" rev-parse HEAD)"
if [[ "$actual_commit" != "$expected_commit" ]]; then
  echo "Expected MihonNooir $expected_commit; found $actual_commit." >&2
  exit 2
fi
if [[ -n "$(git -C "$hub_root" status --porcelain)" ]]; then
  echo "The MihonNooir reference checkout has local changes; refusing to generate goldens." >&2
  exit 2
fi
if ! command -v "$compiler" >/dev/null 2>&1; then
  echo "Kotlin/JVM compiler not found. Set KOTLINC or install Kotlin 2.2.20." >&2
  exit 2
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
bridge="$hub_root/overlay/app/src/main/java/dev/nooir/bridge"
"$compiler" -nowarn \
  "$bridge/PageSlicePlanner.kt" \
  "$bridge/PanelDetectionCore.kt" \
  "$bridge/PanelSafeSlicePlanner.kt" \
  "$bridge/PanelViewportPlanner.kt" \
  "$bridge/PanelAutoFit.kt" \
  "$bridge/PanelContextPeek.kt" \
  "$bridge/PanelWhitespaceCrop.kt" \
  "$bridge/PanelReadableSliceRefiner.kt" \
  "$website_root/tests/parity/HubPanelGolden.kt" \
  -include-runtime -d "$tmp/hub-panel-golden.jar"
java -jar "$tmp/hub-panel-golden.jar" \
  "$website_root/tests/fixtures/hub-panel-parity-v1.spec" \
  "$website_root/tests/fixtures/hub-panel-golden-v1.json"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert d["hubCommit"] == sys.argv[2]; assert len(d["panelGrid"]["rtl"]["regions"]) == 6; assert len(d["safeTall"]["slices"]) == 3' \
  "$website_root/tests/fixtures/hub-panel-golden-v1.json" "$expected_commit"
echo "Generated Hub panel/slicing goldens from MihonNooir $expected_commit."
