#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC_JS:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc-js}"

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
  echo "The MihonNooir reference checkout has local changes; refusing to compile it." >&2
  exit 2
fi
if ! command -v "$compiler" >/dev/null 2>&1; then
  echo "Kotlin/JS compiler not found. Set KOTLINC_JS or install Kotlin 2.2.20." >&2
  exit 2
fi
compiler="$(command -v "$compiler")"
compiler_home="$(cd "$(dirname "$compiler")/.." && pwd)"
stdlib="$compiler_home/lib/kotlin-stdlib-js.klib"
if [[ ! -f "$stdlib" ]]; then
  echo "Kotlin/JS standard library is missing from $compiler_home." >&2
  exit 2
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/klib" "$tmp/js" "$website_root/src/generated"
bridge="$hub_root/overlay/app/src/main/java/dev/nooir/bridge"
sources=(
  "$bridge/PageSlicePlanner.kt"
  "$bridge/NaturalPageOrder.kt"
  "$bridge/PanelDetectionCore.kt"
  "$bridge/PanelSafeSlicePlanner.kt"
  "$bridge/PanelViewportPlanner.kt"
  "$bridge/PanelAutoFit.kt"
  "$bridge/PanelContextPeek.kt"
  "$bridge/PanelWhitespaceCrop.kt"
  "$bridge/PanelReadableSliceRefiner.kt"
  "$website_root/tests/parity/HubPanelEngineExports.kt"
)
module="nooirHubPanel"
if ! "$compiler" -nowarn -Xir-produce-klib-file -Xir-module-name="$module" \
  -ir-output-dir "$tmp/klib" -ir-output-name "$module" -module-kind es \
  -libraries "$stdlib" "${sources[@]}" >"$tmp/compile.log" 2>&1; then
  cat "$tmp/compile.log" >&2
  exit 1
fi
if ! "$compiler" -nowarn -Xir-produce-js -Xir-dce -Xir-module-name="$module" \
  -ir-output-dir "$tmp/js" -ir-output-name hubPanelEngine -module-kind es \
  -main noCall -libraries "$stdlib" -Xinclude="$tmp/klib/$module.klib" \
  >"$tmp/compile.log" 2>&1; then
  cat "$tmp/compile.log" >&2
  exit 1
fi
generated="$tmp/js/hubPanelEngine.mjs"
if [[ ! -s "$generated" ]] || ! rg -q 'hubDetectPanels' "$generated"; then
  echo "Kotlin/JS compilation did not produce the Hub panel API." >&2
  exit 1
fi
{
  printf '/* Generated from MihonNooir %s by scripts/build-hub-panel-engine.sh. MIT-licensed; see LICENSES/MihonNooir-MIT.txt. */\n' "$expected_commit"
  cat "$generated"
} > "$website_root/src/generated/hubPanelEngine.mjs"
chmod 644 "$website_root/src/generated/hubPanelEngine.mjs"

echo "Built Hub panel engine from MihonNooir $expected_commit ($(wc -c < "$website_root/src/generated/hubPanelEngine.mjs") bytes)."
