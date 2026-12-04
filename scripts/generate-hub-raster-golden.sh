#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${1:-${NOOIR_HUB_SOURCE_ROOT:-/tmp/nooir-hub-parity-full}}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc}"

if [[ ! -d "$hub_root" ]] || ! git -C "$hub_root" rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "Pass a complete MihonNooir checkout at commit $expected_commit." >&2
  exit 2
fi
if [[ "$(git -C "$hub_root" rev-parse HEAD)" != "$expected_commit" ]]; then
  echo "Hub raster goldens require MihonNooir $expected_commit." >&2
  exit 2
fi
if [[ -n "$(git -C "$hub_root" status --porcelain)" ]]; then
  echo "The MihonNooir reference checkout has local changes; refusing to compile it." >&2
  exit 2
fi
if [[ ! -f "$hub_root/desktop/cli/NooirDesktopCli.kt" ]]; then
  echo "The Hub desktop renderer source is absent; use a full, non-sparse checkout." >&2
  exit 2
fi
if [[ ! -x "$compiler" ]]; then
  echo "Kotlin/JVM compiler not found. Set KOTLINC or install Kotlin 2.2.20." >&2
  exit 2
fi
version="$("$compiler" -version 2>&1)"
if [[ "$version" != *"2.2.20"* ]]; then
  echo "Expected Kotlin/JVM compiler 2.2.20; found: $version" >&2
  exit 2
fi

bridge="$hub_root/overlay/app/src/main/java/dev/nooir/bridge"
manga="$hub_root/overlay/app/src/main/java/dev/nooir/mangabridge"
sources=(
  "$bridge/XtcCodec.kt" "$bridge/ExportFormats.kt" "$bridge/NooirDeviceProfiles.kt"
  "$bridge/BookArchiveWriter.kt" "$bridge/Epub2Writer.kt" "$bridge/GrayscaleConverter.kt"
  "$bridge/GrayscalePng.kt" "$bridge/SmartArchiveCompression.kt" "$bridge/SmartArchiveEncoder.kt"
  "$bridge/PngLosslessRepack.kt" "$bridge/NaturalPageOrder.kt" "$bridge/PageSlicePlanner.kt"
  "$bridge/PanelContextPeek.kt" "$bridge/PanelDetectionCore.kt" "$bridge/PanelViewportPlanner.kt"
  "$bridge/PanelAutoFit.kt" "$bridge/PanelWhitespaceCrop.kt" "$bridge/PanelSafeSlicePlanner.kt"
  "$bridge/PanelReadableSliceRefiner.kt" "$manga/MangaConversionSettingsCore.kt"
  "$hub_root/desktop/cli/NooirDesktopCli.kt" "$website_root/tests/parity/HubRasterGolden.kt"
)

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$compiler" "${sources[@]}" -include-runtime -d "$tmp/hub-raster-golden.jar"
java -Djava.awt.headless=true -cp "$tmp/hub-raster-golden.jar" \
  dev.nooir.desktop.HubRasterGoldenKt "$website_root/tests/fixtures"
