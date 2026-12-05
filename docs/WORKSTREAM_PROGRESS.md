# Nooir Website workstream progress

**Updated:** 2026-12-05 16:39 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** CBZ writer parity; Device Toolkit remains read-only

## Current work

- Added an isolated TypeScript port of Mihon-Nooir's experimental lossless PNG repacker at pinned commit `b5edb30235bdf7bb431b03434e708ee856158dbb`. A Kotlin-generated synthetic RGBA fixture verifies Hub/browser output scanline parity, exact non-IDAT chunk preservation and rejection behavior for malformed chunks, APNG, trailing zlib data and incomplete PNGs. The function has no worker/UI connection.
- The smart-compression quality/selection policy from the same pinned Hub commit retains its Kotlin goldens for five Android ARGB metrics and eleven threshold/fallback decisions. Neither primitive is active in conversion. Bitmap/JPEG candidates and actual writer-size parity remain open; keep smart compression disabled.
- Added level-specific payload measurements for actual website ZIP writer levels 1/6/9. Exact and noisy 128-byte fixtures match pinned Java sizes; three tiny repeated-byte candidates are 1 byte smaller in fflate at each level. Candidate decisions on real Android-produced page encodings remain the next gate.
- Compiled pinned Hub `SmartArchiveEncoder.kt` and `AndroidArchiveCompression.kt` against Robolectric native Android API 35. A synthetic 257 × 129 page produced PNG repack and JPEG 95/88/78 candidates; browser decoding matched quality checks and all four Hub mode selections. This is a one-image experimental matrix with no worker/UI path.
- Added transparent-artwork candidates: Android detects every JPEG's alpha loss and retains PNG for HIGH/BALANCED/SMALL; browser decoding confirms the same. This is synthetic quality-gate evidence, not production integration.
- Added thin one-pixel strokes over a textured synthetic page. Browser selections matched Hub (JPEG 95 for HIGH/BALANCED, JPEG 88 for SMALL); observed dark recall remained 1.0, so the dark-detail threshold boundary itself still needs a loss fixture.
- Ported Hub's CBZ archive writer and moved web CBZ conversion through the selected profile rasterizer before packaging. Pinned Hub source generates a two-page synthetic golden with ordered member names, hashes, cover/chapter metadata, and Nooir metadata. The worker integration remains a narrow default grayscale path; EPUB output, smart compression and device-reader behavior are still open.
- Fflate level-6 measurement matches its level-6 EPUB ZIP writer. It measures 4 bytes for a repetitive fixture where Hub Java `Deflater` measures 5. CBZ uses level 1 and compression-only level 9, so target writer measurements still need adapters. Smart compression remains unverified and disabled.
- Published ZIP preflight (`e414d8b`) and the expiring encrypted backup journal (`9f43148`) remain in the assigned branch. The journal is not connected to live device reads or backup export.

## Validation

- Full Vitest: **118/118 across 19 files**; production build passed.
- `npm run test:hub-compression-parity`: **5/5** focused tests, regenerating Java size goldens from clean pinned Hub source and fflate measurements with Kotlin 2.2.20.
- `npm run test:hub-png-repack-parity`: **4/4** focused tests from the clean pinned Hub source, including trailing-byte rejection at a byte-aligned DEFLATE end; PNG test fixture is synthetic. `npm run build` passed.
- `npm run test:android-parity`: **9/9** Robolectric raster/codec tests, including pinned Hub encoder, transparent and thin-line artwork.
- `npx playwright test e2e/smart-compression.spec.ts`: **1/1** Chromium candidate decode/selection test across all three synthetic profiles.
- `npm run test:hub-cbz-writer-parity`: pinned Hub `BookArchiveWriter.kt` passed with a **4-member** golden (49,756 bytes total). TypeScript CBZ writer parity tests passed **2/2**; Chromium worker CBZ test and selectable-format CBZ test passed **1/1 each**. Full Vitest passed **120/120 across 20 files** and production build passed.
- The latest published WebKit run for `9223239` passed both mobile and smart-compression checks. A WebKit CBZ worker test is added locally but has not yet run; local browser downloads previously returned HTTP 403. This is not physical iPhone validation.
- Published archive flow evidence remains **5/5** targeted Chromium tests; the backup IndexedDB flow remains **1/1** synthetic Chromium test. No browser-visible UI changed in the compression primitive follow-ups.
- No simulator, physical reader, phone or firmware write/backup/recovery was used. Test logs/traces are summarized, not separately archived.

## Unpublished changes and blockers

- Current unpublished changes add a pinned Hub CBZ writer golden, TypeScript writer port, and profile-raster worker integration. Synthetic coverage verifies one cover page end to end plus a two-page mixed PNG/JPEG writer input. Smart compression remains disconnected from the worker/UI.
- The Android API 35 dark-recall experiment did not find a valid codec-loss fixture: sparse 79-luma marks and one-pixel halftone, as well as the prior thin-line fixture, all retained dark recall 1.0 at JPEG qualities 95/88/78. The attempted assertion was removed; the gate remains covered by synthetic row-metric and selector-threshold tests.
- Test output summaries are in `docs/TESTING.md`; CI artifacts are retained by workflow, but local console logs and traces are not separately archived.
- Complete compression parity still needs Android-compatible PNG/JPEG candidate generation, actual output-book size comparisons and candidate decisions across shared synthetic manga pages. The current primitives alone do not enable this feature.
- Device reads still need Master/C3's accepted unique device identity and exact model/revision read/reset contract. Flashing, restore and stock recovery remain locked. The coordination request is [Website issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7438082342).
- Secure companion transport/pairing and C3 resource trust/package acceptance remain pending. The private phone preview and physical iPhone/simulator validation are unavailable because Cloud Environment exposes SSH only, not an HTTP portal or hardware simulator.

## Next steps

1. Expand profile-raster CBZ coverage across image, image-led EPUB and PDF sources, then validate chapter/cover metadata and archive-size behavior against Hub.
2. Port and validate Hub's separate EPUB 2 and EPUB 3 writers; preserve exact first-entry and metadata requirements.
3. Continue large-archive resource and bounded-memory tests. Keep smart compression disabled until actual full-book Android/browser candidate choices and compressed sizes are measured.
4. Resume backup integration only after an owner-approved unique device identity and read/reset contract.

**Approval decisions:** None for local synthetic writer parity. Live device identity, transport trust, reads/writes, production resources and firmware operations remain owner-reviewed gates.
