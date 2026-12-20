#!/usr/bin/env bash
set -euo pipefail

website_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
hub_root="${NOOIR_HUB_SOURCE_ROOT:-/tmp/nooir-hub-parity-full}"
expected_commit="b5edb30235bdf7bb431b03434e708ee856158dbb"
wrapper="$website_root/tests/android-raster/mvnw"
pom="$website_root/tests/android-raster/pom.xml"
work="$website_root/tests/android-raster/target"
compiler="${KOTLINC:-/tmp/nooir-toolchain/kotlinc/bin/kotlinc}"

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
if [[ ! -f "$hub_root/overlay/app/src/main/java/dev/nooir/mangabridge/AndroidPageSource.kt" ]]; then
  echo "The pinned AndroidPageSource source is missing from the Hub checkout." >&2
  exit 2
fi
if [[ ! -x "$compiler" ]] && ! command -v "$compiler" >/dev/null 2>&1; then
  echo "Kotlin compiler 2.2.20 is required. Set KOTLINC or install it at /tmp/nooir-toolchain/kotlinc/bin/kotlinc." >&2
  exit 2
fi
if [[ "$("$compiler" -version 2>&1)" != *"2.2.20"* ]]; then
  echo "Expected Kotlin compiler 2.2.20; found: $("$compiler" -version 2>&1)." >&2
  exit 2
fi

mkdir -p "$work/dependencies" "$work/maven-local" "$work/maven-home" "$work/robolectric-home" "$work/generated"
settings="$work/maven-settings.xml"
python3 - "$settings" <<'PY'
import os
import sys
import urllib.parse
from xml.sax.saxutils import escape

path = sys.argv[1]
proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or os.environ.get("HTTP_PROXY") or os.environ.get("http_proxy")
proxy_xml = ""
mirror_xml = (
    "<mirrors><mirror><id>central-google-mirror</id><mirrorOf>central</mirrorOf>"
    "<url>https://maven-central.storage-download.googleapis.com/maven2/</url></mirror></mirrors>"
)
if proxy:
    parsed = urllib.parse.urlsplit(proxy)
    if not parsed.scheme or not parsed.hostname or not parsed.port:
        raise SystemExit("The configured HTTP(S) proxy URL is incomplete; provide a Maven settings file separately.")
    if parsed.username or parsed.password:
        raise SystemExit("This parity script does not write proxy credentials into Maven settings; use an approved Maven settings file.")
    protocol = "https" if parsed.scheme == "https" else "http"
    proxy_xml = (
        "<proxies><proxy><id>managed-network</id><active>true</active>"
        f"<protocol>{protocol}</protocol><host>{escape(parsed.hostname)}</host>"
        f"<port>{parsed.port}</port><nonProxyHosts>localhost|127.0.0.1</nonProxyHosts>"
        "</proxy></proxies>"
    )
with open(path, "w", encoding="utf-8") as target:
    target.write("<settings xmlns=\"http://maven.apache.org/SETTINGS/1.2.0\">" + proxy_xml + mirror_xml + "</settings>\n")
PY

# Use the same Maven Central mirror as the dependency resolver for the wrapper
# distribution too. The default repo.maven.apache.org endpoint intermittently
# fails on the Android runner before any raster goldens can execute.
MVNW_REPOURL="${MVNW_REPOURL:-https://maven-central.storage-download.googleapis.com/maven2}" \
MAVEN_USER_HOME="$work/maven-home" "$wrapper" \
  -s "$settings" \
  -Dmaven.repo.local="$work/maven-local" \
  -f "$pom" \
  org.apache.maven.plugins:maven-dependency-plugin:3.8.1:copy-dependencies \
  -DincludeScope=test \
  -DoutputDirectory="$work/dependencies" \
  -q

for archive in "$work"/dependencies/*.aar; do
  [[ -f "$archive" ]] || continue
  base="$(basename "$archive" .aar)"
  unzip -p "$archive" classes.jar > "$work/dependencies/${base}-classes.jar"
done

dependency_cp="$(find "$work/dependencies" -maxdepth 1 -type f -name '*.jar' -printf '%p:' | sed 's/:$//')"
bridge="$hub_root/overlay/app/src/main/java/dev/nooir/bridge"
manga="$hub_root/overlay/app/src/main/java/dev/nooir/mangabridge"
test_jar="$work/hub-android-raster-tests.jar"

"$compiler" \
  "$bridge/GrayscaleConverter.kt" \
  "$bridge/XtcCodec.kt" \
  "$bridge/ExportFormats.kt" \
  "$bridge/NooirDeviceProfiles.kt" \
  "$bridge/PanelDetectionCore.kt" \
  "$bridge/PageSlicePlanner.kt" \
  "$bridge/PanelAutoFit.kt" \
  "$bridge/PanelContextPeek.kt" \
  "$bridge/PanelSafeSlicePlanner.kt" \
  "$bridge/PanelViewportPlanner.kt" \
  "$bridge/PanelWhitespaceCrop.kt" \
  "$bridge/PanelReadableSliceRefiner.kt" \
  "$bridge/NaturalPageOrder.kt" \
  "$bridge/PngLosslessRepack.kt" \
  "$bridge/SmartArchiveCompression.kt" \
  "$bridge/SmartArchiveEncoder.kt" \
  "$bridge/BookArchiveWriter.kt" \
  "$bridge/Epub2Writer.kt" \
  "$manga/MangaConversionSettingsCore.kt" \
  "$manga/PanelDiagnosticArchive.kt" \
  "$manga/AndroidPageSource.kt" \
  "$manga/AndroidArchiveCompression.kt" \
  "$website_root/tests/parity/HubAndroidRasterGolden.kt" \
  "$website_root/tests/parity/HubAndroidCompressionGolden.kt" \
  -cp "$dependency_cp" \
  -include-runtime \
  -d "$test_jar"

java \
  -Dmaven.repo.local="$work/maven-local" \
  -Duser.home="$work/robolectric-home" \
  -Drobolectric.usePreinstrumentedJars=true \
  -Dnooir.website.root="$website_root" \
  -Dnooir.android.output="$work/generated" \
  -Dnooir.collectAndroidRasterDeltas=true \
  -Dnooir.updateGoldens="${UPDATE_HUB_ANDROID_GOLDENS:-false}" \
  -Dnooir.updateCompressionGoldens="${UPDATE_HUB_COMPRESSION_GOLDENS:-false}" \
  -cp "$test_jar:$dependency_cp:$website_root/tests/android-raster/src/test/resources" \
  org.junit.runner.JUnitCore dev.nooir.parity.HubAndroidRasterGolden dev.nooir.parity.HubAndroidCompressionGolden

node "$website_root/scripts/add-fflate-smart-compression-sizes.mjs"
