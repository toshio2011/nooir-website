# Nooir Website Workstream Progress

**Updated:** 2026-12-05 UTC  
**Branch:** `codex/nooir-tools-parity`  
**Phase:** independent implementation and parity qualification

## Current work

- **Completed in this checkpoint:** lazy-load Book Tools and the installer; load PDF.js only for PDF input; stream PDF pages through XTC/XTCH/EPUB conversion and avoid extra page PNG encoding for XTC/XTCH. The verified mobile panel settings now include panel mode, reading direction, Context Peek, overview and opening-page handling. Android goldens now cover a seven-case writer matrix and LTR recovery coordinates. Updated WebKit coverage targets the lazy-mounted converter and enabled verified settings.
- **Also completed:** refreshed synthetic mobile screenshots, converter parity notes, and multi-device firmware readiness notes against C3's device-aware OTA contract.
- **Still ongoing:** broader Hub parity for additional recovery geometries, panel settings, image codecs, EPUB/CBZ writers, compression policy and device-reader behavior; mobile lifecycle/memory coverage; reconciliation of C3's signed release and resource catalog contracts.

## Unpublished changes

The implementation and evidence in this checkpoint are for the development branch only. They are not merged to `main`, deployed to GitHub Pages, or enabled as a public flashing service. The resource catalog remains empty and direct firmware flashing remains locked.

## Latest validation

- `npm run test:all`: passed — 49/49 Vitest tests, production build, and 24/24 Chromium tests.
- `npm run test:pwa`: passed — 1/1 Chromium test verifies shell update, offline reopen and exclusion of private book content from caches.
- `npm run test:hub-parity`: passed — 5/5 shared Kotlin/JS versus JVM geometry tests.
- `npm run test:android-parity`: passed — 5/5 Robolectric Android golden tests, including recovery and the seven-case XTC/XTCH writer matrix.
- `VITE_BASE_PATH=/nooir-website/ npm run build`: passed for GitHub Pages base-path output.
- Raster reference: Android Bitmap/Canvas output matches Chromium on the checked synthetic fixtures, including the inner-recovery output; the separate Hub Java2D comparison remains 99,102/384,000 pixels different on its X4 fixture and is documented as a platform-specific renderer difference.
- Updated WebKit test is **not yet validated**. Local `npm run test:webkit` cannot launch because `/tmp/nooir-playwright-browsers/webkit-2388/pw_run.sh` is absent; the earlier browser download returned HTTP 403. The branch workflow should run the revised test after this checkpoint is pushed. Its previous green Actions run predates these assertions.

## Blockers and acceptance gates

- No physical Android or iPhone/Safari validation has been performed. WebKit CI emulation is not device acceptance.
- C3's OTA contract names device-specific artifacts, but the website still needs the accepted signed wire format, signing algorithm and key lifecycle/trust anchor, exact cross-workstream device identity, and signed `sourceRevision`/build provenance semantics. A shared source revision does not establish binary interchangeability.
- Per-device first-install/recovery plans, partition layouts and physical acceptance are not approved. No trusted release keys or approved install plans are configured here.
- C3's resource package bytes, signature/trust handoff, compatibility and provenance details are pending; production catalog entries and direct install therefore remain disabled.
- Workspace issue: WebKit browser binary unavailable locally as described above. Other current validation runners work; the full Hub source test suite is available from a non-sparse checkout.

## Dependencies and next steps

- **Dependencies:** pinned MihonNooir source at `b5edb30235bdf7bb431b03434e708ee856158dbb`; C3's device-aware OTA contract checkpoint `f3003eb9acda7989ea0ed58388a0a69155474937`; C3's resource `AssetCatalog` contract checkpoint `198e4f7a31742481584e4f0c8cdf2850325e514a`; master integration coordination `40c627b93a5b9da4056b15c3af9bbfd85290d82d`.
- **Next:** inspect the WebKit Actions result for this branch update; fix any browser-specific failures; add more Android inner-panel recovery fixtures and profile/settings combinations; continue EPUB/PDF/CBZ and compression parity; reconcile the website adapter with the accepted C3 manifest/catalog contracts while keeping production data empty.
- **Approval needed:** separate approval before public deployment or any physical firmware write. Cross-workstream owners must accept signing/trust, device identity, provenance, and each device's installation/recovery plan before production firmware/resource distribution is enabled.
