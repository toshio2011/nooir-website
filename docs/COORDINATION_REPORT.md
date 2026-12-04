# Workstream E — coordination handoff

Date: 2026-12-04

Reference implementation: MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`

Preserved website checkpoint: `e3544d9e92283a8eb09475665744a06bcbf8a18d`

## Website and source status

- Work remains on the independent `codex/nooir-tools-parity` branch. The Folio Nooir C3/S3/Picco, Nooir Hub and emulator development branches were not modified.
- The responsive Nooir site, local tools section, release UI, device catalogue, help links and Emulator Coming Soon state remain in place. Desktop, dark theme, mobile and synthetic core-comparison screenshots are saved in `docs/screenshots/`.
- The pre-publication audit scanned 36 changed files and found no credential patterns or private/credential-like filenames. Its only book-format file is `tests/fixtures/synthetic-pages.pdf`, a generated two-page blank-vector fixture; the only raster input fixture is a 32 × 48 synthetic image. There are no private archive assets or real firmware binaries.
- License notices and `package-lock.json` are preserved. The resource catalog is metadata-only and contains zero assets.
- Environment draft `Nooir-Website` has a tested install script for Node/npm/Python/Git, a checksum-verified Kotlin compiler and pinned read-only MihonNooir source, plus start instructions. The restricted network draft includes `toshio2011.github.io` with the existing GitHub API and Playwright domains. Draft save and read-back succeeded; it requires owner review/save followed by environment publish and did not change this running environment. This instance currently exposes SSH only, so there is no private preview portal or preview URL.

## Nooir Tools parity status

The web port must match Hub algorithms, settings, defaults, ordering, coordinates and output behavior. Shared Hub/browser golden tests now pass for grayscale levels, packed XTC/XTCH page payloads and deterministic complete one-page XTC/XTCH files. Full conversion-workflow image parity has not been established, so the browser conversion paths remain prototypes and no end-to-end conversion feature is marked complete.

- Browser image/CBZ/ZIP → XTC/XTCH: worker conversion, output inspection and exact Hub-source grayscale/page/file goldens are present. Browser image decoding/resampling and end-to-end output have not been compared against Hub output pixels.
- Image-only EPUB import follows local OPF spine order and refuses silent text loss. It is not full Hub EPUB import parity.
- PDF input is locally rasterized by PDF.js with page order, resource bounds, cancellation and malformed-file coverage. Hub text-aware/reflow PDF behavior and page-image parity are not validated.
- ZIP compression-only preserves member bytes but does not yet match Hub smart compression policy.
- Web URL extraction is limited to explicit anonymous HTTPS pages that permit browser CORS. It is not claimed to match Hub source discovery/extraction.
- Manga panel detection, safe splitting, Auto Fit, oversized panel enlargement, Context Peek, full-page overview and remaining conversion settings remain disabled or incomplete. No browser panel coordinates/order have been compared.
- Exact Hub raw settings defaults and the difference between raw defaults and the selected Manga preset are documented in `NOOIR_TOOLS_WEB_EDITION.md`.

The official Kotlin 2.2.20 compiler is installed under `/tmp` after SHA-256 verification. Hub `tests/run.sh` passed earlier codec, format and settings checks, then stopped at a checked-in compile command for `desktop/cli/NooirDesktopCli.kt`, which is absent from the pinned checkout. Fourteen directly compiled Hub detector/planner tests passed, covering panel coordinates, regressions, safe slicing, viewport order, Auto Fit, Context Peek, crops and readable-slice refinement. These are reference-only results; website panel features remain disabled. The next parity gate is a shared synthetic source image and an end-to-end browser vs Android/Hub comparison using identical settings, with page images, panel coordinates/order, output format and EPUB/CBZ structure all validated.

Current validation in the web repository: 42 Vitest tests, production TypeScript/Vite build, and 13 Chromium browser tests pass. The browser suite covers exact Hub codec/file goldens, a pixel-identical side-by-side comparison for XTC legacy and XTCH Bayer synthetic page outputs, conversion/inspection, synthetic PDF ordering, malformed PDF, interrupted PDF cancellation with no partial output, image-only EPUB import, ZIP byte preservation, manual firmware metadata checks, responsive navigation/theme and screenshots. The full worker conversion tests are not Android/Hub end-to-end parity evidence.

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
- C3 still owns pack formats, generation, compatibility, authenticity/signing, and device installation requirements. The metadata envelope and versioned route proposal in `RESOURCE_CATALOG_CONTRACT.md` need C3 acceptance before publishing catalog entries.
- The actual Pages HTTPS endpoint, cache/MIME behavior, checksum/signature flow and any direct-device CORS contract have not been verified. No resource installation button is active.

## Outstanding blockers and next steps

1. Reconcile the pinned Hub test runner's stale reference to the missing `desktop/cli/NooirDesktopCli.kt` before claiming the full suite passed.
2. Add shared end-to-end synthetic image fixtures; compare Android/Hub and browser rendered pages, panel coordinates/page order, and actual exported EPUB/CBZ structures. Keep unproven workflows labeled as prototypes or disabled.
3. Obtain the signed release manifest schema/key from C3 and owner-approved, separately validated installation/recovery plans before unlocking flashing.
4. Get C3 acceptance of the resource catalog envelope and future direct-install/CORS contract before adding resource packages.
5. Owner reviews and publishes the saved environment draft; configure an HTTP preview portal if an in-chat private preview is wanted. No preview portal currently exists.
6. Push the audited source checkpoint to the official repository's independent development branch. Public Pages deployment remains separately gated and has not occurred.

The standalone Web Emulator remains deferred and is not a prerequisite for website or converter work.
