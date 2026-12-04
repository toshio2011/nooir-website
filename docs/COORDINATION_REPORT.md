# Workstream E — coordination handoff

Date: 2026-12-04

Reference implementation: MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`

Preserved website checkpoint: `e3544d9e92283a8eb09475665744a06bcbf8a18d`

## Website and source status

- Work remains on the independent `codex/nooir-tools-parity` branch. The Folio Nooir C3/S3/Picco, Nooir Hub and emulator development branches were not modified.
- The responsive Nooir site, local tools section, release UI, device catalogue, help links and Emulator Coming Soon state remain in place. Desktop, dark theme, mobile and synthetic core-comparison screenshots are saved in `docs/screenshots/`.
- The initial pre-publication audit scanned 36 files with no credential patterns or private/credential-like filenames. The current parity additions use generated grayscale panels, a 613 × 1017 synthetic raster and a two-page blank-vector PDF; output PNGs are generated goldens/screenshots. A fresh source scan also found no credentials, private archive assets or real firmware binaries.
- License notices and `package-lock.json` are preserved. The resource catalog is metadata-only and contains zero assets.
- Environment draft `Nooir-Website` has a tested install script for Node/npm/Python/Git, the checksum-verified Kotlin compiler, a pinned Hub Kotlin/JS source checkout and a separate full Hub checkout for renderer goldens/tests, plus start instructions. The restricted network draft includes `toshio2011.github.io` with the existing GitHub API and Playwright domains. Draft save and read-back succeeded; it requires owner review/save followed by environment publish and did not change this running environment. This instance currently exposes SSH only, so there is no private preview portal or preview URL.

## Nooir Tools parity status

The web port must match Hub algorithms, settings, defaults, ordering, coordinates and output behavior. Shared Hub/browser golden tests now pass for grayscale levels, packed XTC/XTCH page payloads and deterministic complete one-page XTC/XTCH files. Full conversion-workflow image parity has not been established, so the browser conversion paths remain prototypes and no end-to-end conversion feature is marked complete.

- Browser image/CBZ/ZIP → XTC/XTCH: worker conversion, output inspection and exact Hub-source grayscale/page/file goldens are present. A generated 613 × 1017 source rendered by the pinned Hub desktop CLI and browser worker produced a 480 × 800 X4/XTCH file; after parsing the actual file, 100,069 of 384,000 pixels differ from the Hub JVM preview (maximum shade difference 170). The comparison screenshot is saved. This is an explicit failed parity gate, not a completed feature; Android `Bitmap`/`Canvas` comparison remains outstanding.
- Finished-file inspector: fixed shade scaling so its displayed pixels now match the decoded XTC/XTCH page bytes exactly. The synthetic test checks file metadata and the actual parsed-page preview.
- Image-only EPUB import follows local OPF spine order and refuses silent text loss. It is not full Hub EPUB import parity.
- PDF input is locally rasterized by PDF.js with page order, resource bounds, cancellation and malformed-file coverage. Hub text-aware/reflow PDF behavior and page-image parity are not validated.
- ZIP compression-only preserves member bytes but does not yet match Hub smart compression policy.
- Web URL extraction is limited to explicit anonymous HTTPS pages that permit browser CORS. It is not claimed to match Hub source discovery/extraction.
- The pinned Hub geometry algorithms are now compiled into a browser Kotlin/JS module directly from the Hub sources. Four JVM-vs-browser-engine parity tests and a Chromium screenshot compare exact synthetic panel coordinates/order, safe-cut plans, viewport/Auto Fit, Context Peek, overview ordering, readability refinement and crop guards. This is geometry-module evidence only: AndroidPageSource orchestration, source-image decoding/resampling, rendered panel pixels and end-to-end exported files are not yet equivalent. Panel UI controls remain disabled.
- Exact Hub raw settings defaults and the difference between raw defaults and the selected Manga preset are documented in `NOOIR_TOOLS_WEB_EDITION.md`.

The official Kotlin 2.2.20 compiler is installed under `/tmp` after SHA-256 verification. The full Hub `tests/run.sh` completed successfully from an isolated, non-sparse checkout at the pinned SHA, including the desktop CLI and panel/export checks. The prior missing-file observation was caused by the sparse website reference checkout omitting a file tracked by that commit. No Hub stale-reference report was filed. The website's JVM and compiled Kotlin/JS engine now produce the same panel coordinates, reading order, layout plans and refinements on the shared synthetic fixture set; see [the parity screenshot](screenshots/hub-panel-coordinate-parity.png). This does not yet cover source decode/resampling, rendered panels or web-worker integration.

Current validation in the web repository: 46 Vitest tests, production TypeScript/Vite build, and 15 Chromium browser tests pass. The browser suite covers exact Hub codec/file goldens, panel-coordinate parity, the measured (nonmatching) Hub desktop/browser raster output, output inspection, conversion, PDF ordering/error/cancellation, image-only EPUB import, ZIP byte preservation, manual firmware metadata checks, responsive navigation/theme and screenshots. The renderer comparison explicitly remains a failed parity gate and does not establish Android/Hub end-to-end parity.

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

- Site distribution scaffolding is present for language packs, hyphenation, fonts and complete offline resource ZIPs.
- `public/resources/catalog.v1.json` is an empty versioned metadata catalog. It contains no package bytes and no copied CrossInk content.
- C3 still owns pack formats, generation, compatibility, authenticity/signing, and device installation requirements. The metadata envelope and versioned route proposal in `RESOURCE_CATALOG_CONTRACT.md` need C3 acceptance before publishing catalog entries. The Folio Nooir repository has Issues and Discussions disabled; the website branch retains the proposal for review, and no compatible packages have been added.
- The actual Pages HTTPS endpoint, cache/MIME behavior, checksum/signature flow and any direct-device CORS contract have not been verified. No resource installation button is active.

## Outstanding blockers and next steps

1. Compare the shared synthetic source images, decoded rasters, resampling, rendered output pages, and complete XTC/XTCH files from the Android/Hub and browser pipelines. Add equivalent image fixtures, retain the current Kotlin/JS geometry engine, and keep unverified options disabled.
2. Match Hub EPUB/PDF/CBZ workflows, device profiles, preview behavior and smart compression using the full Hub reference runner and actual output validation.
3. Obtain the signed release manifest schema/key from C3 and owner-approved, separately validated installation/recovery plans before unlocking flashing.
4. Get C3 acceptance of the resource catalog envelope and future direct-install/CORS contract before adding resource packages.
5. Owner reviews and publishes the saved environment draft; configure an HTTP preview portal if an in-chat private preview is wanted. No preview portal currently exists.
6. Keep public Pages deployment separately gated; it has not occurred. This environment exposes SSH only, so no private HTTP preview is available.

The standalone Web Emulator remains deferred and is not a prerequisite for website or converter work.
