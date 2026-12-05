#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${NOOIR_HUB_SOURCE_ROOT:-/tmp/nooir-hub-parity-full}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
compiler="${KOTLINC:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc}"
work="$website_root/tests/android-raster/target"

if [[ ! -d "$hub_root" ]] || [[ "$(git -C "$hub_root" rev-parse --show-toplevel 2>/dev/null || true)" == "" ]]; then
  echo "Pass a complete MihonNooir checkout at $expected_commit, or set NOOIR_HUB_SOURCE_ROOT." >&2
  exit 2
fi
if [[ "$(git -C "$hub_root" rev-parse HEAD)" != "$expected_commit" ]]; then
  echo "Expected MihonNooir $expected_commit; found $(git -C "$hub_root" rev-parse HEAD)." >&2
  exit 2
fi
if [[ -n "$(git -C "$hub_root" status --porcelain)" ]]; then
  echo "The pinned MihonNooir reference checkout has local changes; refusing to compile it." >&2
  exit 2
fi
if [[ "$("$compiler" -version 2>&1)" != *"2.2.20"* ]]; then
  echo "Kotlin compiler 2.2.20 is required. Set KOTLINC to its executable." >&2
  exit 2
fi

mkdir -p "$work"
jar="$work/hub-epub-writer-golden.jar"
"$compiler" \
  "$website_root/tests/parity/HubArchiveWriterTypes.kt" \
  "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/Epub2Writer.kt" \
  "$hub_root/overlay/app/src/main/java/dev/nooir/bridge/BookArchiveWriter.kt" \
  "$website_root/tests/parity/HubEpubWriterGoldenMain.kt" \
  -include-runtime -d "$jar"

java \
  -Dnooir.website.root="$website_root" \
  -Dnooir.updateEpubGoldens="${UPDATE_HUB_EPUB_GOLDENS:-false}" \
  -jar "$jar"
