# Workstream E — coordination handoff

Date: 2026-12-04

Reference implementation: MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`

Preserved website checkpoint: `e3544d9e92283a8eb09475665744a06bcbf8a18d`

## Website and source status

- Work remains on the independent `codex/nooir-tools-parity` branch. The Folio Nooir C3/S3/Picco, Nooir Hub and emulator development branches were not modified.
- The responsive Nooir site, local tools section, release UI, device catalogue, help links and Emulator Coming Soon state remain in place. Desktop, dark theme, mobile and synthetic core-comparison screenshots are saved in `docs/screenshots/`.
- The initial pre-publication audit scanned 36 files with no credential patterns or private/credential-like filenames. The current parity additions use generated grayscale panels, a 613 × 1017 synthetic raster and a two-page blank-vector PDF; output PNGs are generated goldens/screenshots. A fresh source scan also found no credentials, private archive assets or real firmware binaries.
- License notices and `package-lock.json` are preserved. No resource catalog entries, package bytes, firmware artifacts, credentials or copyrighted test books are published.
- Environment draft `Nooir-Website` has a tested install script for Node/npm/Python/Git, the checksum-verified Kotlin compiler, a pinned Hub Kotlin/JS source checkout and a separate full Hub checkout for renderer goldens/tests, plus start instructions. The restricted network draft includes `toshio2011.github.io` with the existing GitHub API and Playwright domains. Draft save and read-back succeeded; it requires owner review/save followed by environment publish and did not change this running environment. This instance currently exposes SSH only, so there is no private preview portal or preview URL.

## Nooir Tools parity status

The web port must match Hub algorithms, settings, defaults, ordering, coordinates and output behavior. The current checkpoint adds native Android raster references and validates two end-to-end browser worker fixtures. The broader conversion workflows remain prototypes and no feature is marked Hub-complete.

- Android raster reference: a pinned Robolectric 4.14.1 native-graphics harness compiles Hub's actual `AndroidPageSource` and shared Kotlin sources on API 35. Chromium matches Android `BitmapFactory` source RGBA, transparent-white compositing, rendered levels, encoded XTCH page bytes and complete books on synthetic fixtures. The grayscale source has 0 / 384,000 output pixel differences; the alpha+dither fixture matches output page bytes.
- Previous raster discrepancy: the 100,069-pixel difference was measured against Hub's desktop Java2D adapter. After adjusting the browser path to match Android Float scaling, truncated bitmap bounds, integer centering and grayscale truncation, Android parity is exact on the shared source; the desktop adapter differs by 99,102 / 384,000 pixels (maximum shade difference 85). Separate Android and desktop screenshots are saved.
- Worker geometry: the exact pinned Hub Kotlin/JS geometry is integrated into the complete image worker path. A generated panel grid matches Android detector rectangles and seven output frames including full-page overview; each output page byte sequence and full book match Android except the four current-time metadata bytes. Auto Fit, safe slicing, crop thresholds, Context Peek, overview and natural filename ordering now pass through Hub-derived functions. Android's second-look inner-panel recovery callback is not yet connected.
- Finished-file inspector: fixed shade scaling so its displayed pixels now match the decoded XTC/XTCH page bytes exactly. The synthetic test checks file metadata and the actual parsed-page preview.
- Image-only EPUB import follows local OPF spine order and refuses silent text loss. It is not full Hub EPUB import parity.
- PDF input is locally rasterized by PDF.js with page order, resource bounds, cancellation and malformed-file coverage. Hub text-aware/reflow PDF behavior and page-image parity are not validated.
- ZIP compression-only preserves member bytes but does not yet match Hub smart compression policy.
- Web URL extraction is limited to explicit anonymous HTTPS pages that permit browser CORS. It is not claimed to match Hub source discovery/extraction.
- The pinned Hub geometry algorithms, including natural filename ordering, are compiled into a browser Kotlin/JS module from the Hub sources. Four JVM-vs-Kotlin/JS parity cases and Chromium worker tests compare panel coordinates/order, safe-cut plans, viewport/Auto Fit, Context Peek, overview ordering, crop guards and actual exported pages. Panel controls remain disabled because the Android inner-panel recovery callback and broader layouts/settings still need parity coverage.
- Exact Hub raw settings defaults and the difference between raw defaults and the selected Manga preset are documented in `NOOIR_TOOLS_WEB_EDITION.md`.

The official Kotlin 2.2.20 compiler is installed under `/tmp` after SHA-256 verification. The full Hub `tests/run.sh` completed successfully from an isolated, non-sparse checkout at the pinned SHA, including the desktop CLI and panel/export checks. The prior missing-file observation was caused by the sparse website reference checkout omitting a file tracked by that commit. No Hub stale-reference report was filed. The compiled Kotlin/JS engine matches the JVM panel geometry results, and the Android/browser image and panel exports match on the checked synthetic fixtures. Android's `recoverInnerPanels` callback, scaled panel-analysis thumbnails and broader settings/device cases remain unverified.

Current validation: 48 Vitest tests, production TypeScript/Vite build, and 17 Chromium tests; Android native raster parity passed three tests and Kotlin/JS geometry parity passed four cases. Browser worker tests compare Android panel-output and transparent-alpha/default-dither exports.

## Firmware release contract

- Manual canonical BIN links are available independently from browser flashing. The saved BIN can be checked against exact GitHub release size/SHA-256 metadata, but this is a transfer-integrity comparison, not an authenticated C3 signature.
- Common signed release manifest and trusted public key/rotation contract have not been supplied. The manifest verified-download path is unavailable.
- Exact device identity, partitions, first-install offsets, protected stock partitions, boot metadata and recovery plans have not passed owner acceptance. Physical installation has not been tested.
- Every flash action remains locked; no physical write or public flashing service has been activated.
- CORS-safe same-origin GitHub Pages mirror paths are documented but not enabled. `toshio2011.github.io` network access is pending owner environment review; no live Pages response has been checked.

Canonical OTA names remain:

| Device | OTA filename |
|---|---|
| XTEINK X3 / original X4 | `firmware.bin` |
| XTEINK X4 Pro | `firmware-x4pro.bin` |
| XTEINK X4 Classic | `firmware-x4c.bin` |
| BOOX Picco | `firmware-picco.bin` |

Do not treat an OTA application image as a first-install or recovery image.

## Nooir Resources contract

- The website parser follows C3 `AssetCatalog` v1 fields, limits and revision/hash-derived `.yaml`/`.cphyph` routes. A separate signed website distribution envelope is proposed to bind exact device/firmware eligibility and manual instructions; it is not accepted or implemented.
- C3's unsigned development candidate contains 30 language packs, nine hyphenation packs and an incomplete offline ZIP. Its declared compatibility is X3 and original X4 on Folio Nooir `1.6.8-dev` only. Production listings and downloads remain empty, and no candidate payloads were copied into the website.
- Review and acceptance requests are documented at [RESOURCE_CATALOG_CONTRACT.md](RESOURCE_CATALOG_CONTRACT.md) and posted in [Issue #1](https://github.com/toshio2011/nooir-website/issues/1#issuecomment-7411772773) at the user's request. C3 remains the source of truth for package hashes and firmware compatibility. GitHub Pages TLS, cache/MIME behavior and direct-device CORS remain unverified; no install action is enabled.

## Outstanding blockers and next steps

1. Connect Android `recoverInnerPanels` through a safe browser thumbnail adapter or retain it as disabled; expand parity fixtures for scaled panel-analysis thumbnails, spread/row layouts, crop margins, overlap, Context Peek and all Auto Fit choices.
2. Match Hub EPUB/PDF/CBZ workflows, device profiles, preview behavior and smart compression using the full Hub reference runner and actual output validation.
3. Obtain the signed release manifest schema/key from C3 and owner-approved, separately validated installation/recovery plans before unlocking flashing.
4. Have C3 supply exact source/keyset bindings and official versioned catalogs/assets; agree signatures, trust rotation and origins before presenting authenticated resources or enabling device installation.
5. Owner reviews and publishes the saved environment draft; configure an HTTP preview portal if an in-chat private preview is wanted. No preview portal currently exists.
6. Keep public Pages deployment separately gated; it has not occurred. This environment exposes SSH only, so no private HTTP preview is available.

The standalone Web Emulator remains deferred and is not a prerequisite for website or converter work.
