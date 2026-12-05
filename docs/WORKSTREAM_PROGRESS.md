# Nooir Website workstream progress

**Updated:** 2026-12-05 17:18 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** EPUB/CBZ archive-size parity; Device Toolkit remains read-only

## Current work

- Added an isolated TypeScript port of Mihon-Nooir's experimental lossless PNG repacker at pinned commit `b5edb30235bdf7bb431b03434e708ee856158dbb`. A Kotlin-generated synthetic RGBA fixture verifies Hub/browser output scanline parity, exact non-IDAT chunk preservation and rejection behavior for malformed chunks, APNG, trailing zlib data and incomplete PNGs. The function has no worker/UI connection.
- The smart-compression quality/selection policy from the same pinned Hub commit retains its Kotlin goldens for five Android ARGB metrics and eleven threshold/fallback decisions. Neither primitive is active in conversion. Bitmap/JPEG candidates and actual writer-size parity remain open; keep smart compression disabled.
- Added level-specific payload measurements for actual website ZIP writer levels 1/6/9. Exact and noisy 128-byte fixtures match pinned Java sizes; three tiny repeated-byte candidates are 1 byte smaller in fflate at each level. Candidate decisions on real Android-produced page encodings remain the next gate.
- Compiled pinned Hub `SmartArchiveEncoder.kt` and `AndroidArchiveCompression.kt` against Robolectric native Android API 35. A synthetic 257 × 129 page produced PNG repack and JPEG 95/88/78 candidates; browser decoding matched quality checks and all four Hub mode selections. This is a one-image experimental matrix with no worker/UI path.
- Added transparent-artwork candidates: Android detects every JPEG's alpha loss and retains PNG for HIGH/BALANCED/SMALL; browser decoding confirms the same. This is synthetic quality-gate evidence, not production integration.
- Added thin one-pixel strokes over a textured synthetic page. Browser selections matched Hub (JPEG 95 for HIGH/BALANCED, JPEG 88 for SMALL); observed dark recall remained 1.0, so the dark-detail threshold boundary itself still needs a loss fixture.
- Ported Hub's CBZ archive writer and moved web CBZ conversion through the selected profile rasterizer before packaging. Pinned Hub source generates a two-page synthetic golden with ordered member names, hashes, cover/chapter metadata, and Nooir metadata. Chromium also validates PDF and image-led EPUB source paths to CBZ; broader source/settings matrices, compression parity and device-reader behavior remain open.
- Ported the pinned Hub EPUB 2 and EPUB 3 archive writers, including chapter/page grouping, metadata, fixed-layout documents, navigation, first-entry storage, and Java UUID v3 default identifiers. Five direct Kotlin goldens cover exact member order and contents; the production worker now packages profile-rendered pages through the port. EPUB/CBZ metadata editing, reader compatibility and full-book compression parity remain open.
- A writer-to-import round trip found that the image-led EPUB parser incorrectly treated image alternative text as visible prose. It now keeps the page image and ignores `alt` as non-visible metadata while continuing to reject actual body prose. All five Hub-writer goldens round-trip through OPF spine order with page bytes unchanged.
- Official EPUBCheck 5.4.0 accepts the website's default per-page EPUB 3 output and both EPUB 2 outputs (single-page and grouped) with no warnings. It reports missing viewport metadata in two XHTML pages for the Hub writer's non-default grouped EPUB 3 mode; the byte-matched mode is not exposed by the website.
- A pinned ZIP-size baseline now records the Java and fflate archive lengths separately from member hashes. With identical synthetic member bytes, browser archives are 129 bytes smaller for CBZ and 193–218 bytes smaller across EPUB 2/3 cases (about 0.24–0.28%). ZIP packaging/compression parity is not exact; no compression-level change has been made.
- Fflate level-6 measurement matches its level-6 EPUB ZIP writer. It measures 4 bytes for a repetitive fixture where Hub Java `Deflater` measures 5. CBZ uses level 1 and compression-only level 9, so target writer measurements still need adapters. Smart compression remains unverified and disabled.
- Published ZIP preflight (`e414d8b`) and the expiring encrypted backup journal (`9f43148`) remain in the assigned branch. The journal is not connected to live device reads or backup export.

## Validation

- Full Vitest: **118/118 across 19 files**; production build passed.
- `npm run test:hub-compression-parity`: **5/5** focused tests, regenerating Java size goldens from clean pinned Hub source and fflate measurements with Kotlin 2.2.20.
- `npm run test:hub-png-repack-parity`: **4/4** focused tests from the clean pinned Hub source, including trailing-byte rejection at a byte-aligned DEFLATE end; PNG test fixture is synthetic. `npm run build` passed.
- `npm run test:android-parity`: **9/9** Robolectric raster/codec tests, including pinned Hub encoder, transparent and thin-line artwork.
- `npx playwright test e2e/smart-compression.spec.ts`: **1/1** Chromium candidate decode/selection test across all three synthetic profiles.
- `npm run test:hub-cbz-writer-parity`: pinned Hub `BookArchiveWriter.kt` passed with a **4-member** golden (49,756 bytes total). TypeScript CBZ writer parity tests passed **2/2**; Chromium worker CBZ test and selectable-format CBZ test passed **1/1 each**. Full Vitest passed **120/120 across 20 files** and production build passed.
- `npm run test:hub-epub-writer-parity`: both pinned Hub writers generated five synthetic goldens totaling **407,972 bytes**; the browser matched entry order and every member size/SHA-256. EPUB writer unit tests passed **7/7**, including chapter grouping, page links, ZIP first-entry storage, malformed input and the Java-derived default identifier.
- `npm run test:hub-cbz-writer-parity` and `npm run test:hub-epub-writer-parity` verify checked-in upstream archive-size files. Full Vitest passed **128/128 across 21 files** and production build passed; focused CBZ/EPUB writer checks passed **9/9**. Uncompressed member order and hashes remain exact; archive byte lengths differ as recorded above.
- Full Vitest passed **128/128 across 21 files**, production build passed, and targeted Chromium EPUB export/import checks passed **2/2**. EPUB 2/3 writer/import tests pass **12/12**. The PDF and image-led EPUB → EPUB3/CBZ source matrix passed **4/4** Chromium tests, checking profile dimensions, page order and writer metadata.
- Official W3C EPUBCheck **5.4.0** was downloaded from its GitHub release and matched the published SHA-256 `33350c61038e71dfb3d45a76aed04bf5481e6d5500cb780f6e98db8bbd15a28c`. Default EPUB 3, EPUB 2 single-page and EPUB 2 grouped synthetic files passed with **0 errors / 0 warnings**. Grouped EPUB 3 produced two `HTM-046` errors because pinned Hub XHTML omits the required viewport meta; this is an upstream parity constraint, not fixed locally.
- WebKit run [47545854025](https://github.com/toshio2011/nooir-website/actions/runs/47545854025) for `10f4903` passed mobile WebKit and Android candidate jobs, including EPUB worker coverage. CI emulation is not physical iPhone validation.
- Published archive flow evidence remains **5/5** targeted Chromium tests; the backup IndexedDB flow remains **1/1** synthetic Chromium test. No browser-visible UI changed in the compression primitive follow-ups.
- No simulator, physical reader, phone or firmware write/backup/recovery was used. Test logs/traces are summarized, not separately archived.

## Unpublished changes and blockers

- Source-matrix tests were published at `d2f3e3b`: synthetic PDF and image-led EPUB convert to EPUB3 and CBZ in **4/4** targeted Chromium checks. Current unpublished changes add measured archive-size baselines from the pinned Hub writers. Hub's grouped EPUB 3 mode needs upstream viewport review before any web exposure; stock-reader behavior and larger worker inputs remain unverified.
- CBZ profile-raster coverage now includes direct image, synthetic PDF and image-led EPUB inputs, plus one mixed PNG/JPEG writer golden; larger books, device settings and compression parity remain open. Smart compression stays disconnected from the worker/UI.
- The Android API 35 dark-recall experiment did not find a valid codec-loss fixture: sparse 79-luma marks and one-pixel halftone, as well as the prior thin-line fixture, all retained dark recall 1.0 at JPEG qualities 95/88/78. The attempted assertion was removed; the gate remains covered by synthetic row-metric and selector-threshold tests.
- Test output summaries are in `docs/TESTING.md`; CI artifacts are retained by workflow, but local console logs and traces are not separately archived.
- Complete compression parity still needs Android-compatible PNG/JPEG candidate generation, actual output-book size comparisons and candidate decisions across shared synthetic manga pages. The current primitives alone do not enable this feature.
- Device reads still need Master/C3's accepted unique device identity and exact model/revision read/reset contract. Flashing, restore and stock recovery remain locked. The coordination request is [Website issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7438082342).
- Secure companion transport/pairing and C3 resource trust/package acceptance remain pending. The private phone preview and physical iPhone/simulator validation are unavailable because Cloud Environment exposes SSH only, not an HTTP portal or hardware simulator.

## Next steps

1. Inspect per-entry compressed-size deltas and evaluate the fflate/Java ZIP representation difference without changing Hub member content.
2. Expand writer coverage to multi-chapter CBZ/EPUB fixtures, irregular page dimensions and remaining source/input combinations.
3. Add malformed/maximum-page archive cases and verify bounds and cancellation on mobile-sized browser contexts; keep grouped EPUB 3 gated until Hub approves the viewport fix.
4. Continue bounded-memory and mobile/PWA work. Keep smart compression disabled until complete Android/browser candidate choices and full-book sizes match.
5. Resume device backup integration only after Master approves the unique identity and safe read/reset contract.

**Approval decisions:** None for local synthetic writer parity. Live device identity, transport trust, reads/writes, production resources and firmware operations remain owner-reviewed gates.
