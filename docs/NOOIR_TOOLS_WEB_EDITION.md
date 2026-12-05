# Nooir Tools Web Edition

## Reference and parity rule

MihonNooir is the authoritative converter. This implementation is checked against MihonNooir commit `b5edb30235bdf7bb431b03434e708ee856158dbb` (Android/Windows shared conversion source). Its algorithms, settings, thresholds, ordering, profiles and format contracts take precedence. The web port must not simplify Hub behavior to make browser work easier.

A browser feature is not considered parity complete until shared synthetic inputs produce reviewed side-by-side Hub/browser evidence: decoded page images, panel coordinates and order where relevant, and structural validation of the exported format. XTC/XTCH hand-authored vectors derived from the Hub codec are useful unit checks, but they do not establish full conversion parity.

## Current browser implementation

All local book conversion runs in a Web Worker. The worker processes a queue sequentially; cancellation terminates the active worker and discards partial output. Browser rendering uses OffscreenCanvas and local files. No book bytes are uploaded to a conversion service.

| Workflow | Current status | What is demonstrated | What remains before parity can be claimed |
|---|---|---|---|
| Image / image ZIP / CBZ → XTC or XTCH | Worker parity in progress | Android API 35 `BitmapFactory`/`Canvas` Robolectric native-graphics and Chromium match decoded RGBA, composited alpha grayscale, rendered page levels, encoded XTC/XTCH pages and complete book bytes on synthetic fixtures; a seven-case worker matrix covers X3/X4/X4 Pro profile dimensions, XTC/XTCH, RTL/LTR, first-page preservation, overview, Context Peek and enlargement | Wider codecs, scaled panel thumbnails, remaining settings combinations, stock-reader behavior, and EPUB/CBZ archive writer parity remain open |
| Image / image ZIP → EPUB 2/3 or CBZ | Implemented prototype; parity incomplete | Archive structure and ordered browser output smoke checks | Hub-derived EPUB/CBZ goldens, EPUB validation and device-reader compatibility comparison |
| Image-only EPUB → XTC / XTCH | Partial import | Local OPF spine order, image resources and safe rejection of text/remote resources are tested | Complete Nooir Hub EPUB import/rendering behavior, metadata/chapter preservation and matching Hub output |
| PDF → XTC / XTCH, EPUB or CBZ | Partial raster path | Synthetic two-page PDF renders locally, retains page order, produces inspectable XTC; malformed PDF fails without output; 300-page/40-megapixel limits are enforced | Hub PDF workflow comparison, text/reflow behavior, output raster comparison, PDF feature matrix and reader validation |
| Archive compression-only | ZIP/CBZ repack preserves uncompressed member bytes and keeps an already-smaller archive unchanged; EPUB output retains its required first, uncompressed `mimetype` entry | Synthetic ZIP and text-only EPUB members round-trip byte-for-byte, EPUB ordering is checked, and generic repacks do not expand an already-compressed archive | Hub smart image-page compression policy/settings and byte/size comparisons against shared manga fixtures remain separate and incomplete |
| Smart image-compression selector | Experimental policy and PNG repacker primitives only; disconnected from the worker/UI | Pinned Kotlin goldens at Mihon-Nooir `b5edb30235bdf7bb431b03434e708ee856158dbb`: five browser row metrics and 11 quality/selection decisions match synthetic cases. The port of Hub's lossless PNG repacker consolidates IDAT, preserves every other chunk byte-for-byte and reproduces the exact synthetic inflated scanlines; malformed CRC/zlib, noncontiguous IDAT, APNG and trailing compressed data including a byte-aligned stream are rejected by both implementations. Fflate levels 1/6/9 match its ZIP entry payload sizes. A pinned Android API 35 synthetic page produced PNG and JPEG 95/88/78 candidates; Chromium decoded those exact candidate files, matched quality metrics within the checked tolerance and reproduced Hub's ORIGINAL/HIGH/BALANCED/SMALL choices (PNG, JPEG 95, JPEG 88 and JPEG 78 respectively). | Broader Android/browser codec matrix, transparent and line-art pages, full-book CBZ/EPUB size comparisons, and reader validation. For the current fixture, fflate raw-ZIP sizes differ from Java by up to 65 bytes at level 6, although all four choices match. The PNG primitive is not wired into conversion; its strict trailing check relies on pinned fflate 0.8.3 inflater state. Keep smart compression disabled until broader parity gates pass. |
| Web links / web novels | Browser-limited text EPUB | Explicit anonymous HTTPS pages that permit CORS can be fetched in listed order | Hub extraction parity and site-specific functionality; browser restrictions remain a hard limit |
| Manga panel-by-panel / Auto Fit | Enabled for a verified subset; other panel settings remain prototypes | Android and Chromium match seven XTC/XTCH writer matrix outputs across X3/X4/X4 Pro profiles, RTL/LTR, overview, 4% Context Peek, enlargement and first-page preservation. Recovery geometry is checked in both reading directions; a mobile settings UI conversion matches the Android X4/XTCH file's page hashes and normalized full-book hash. | More recovery layouts, panel thumbnail sizes/codecs, crop/sparse/overlap boundaries, Row mode, Webtoon and device-reader acceptance |
| XTC / XTCH finished-file inspection | Narrow structural inspector | Actual saved files are parsed with bounds checks and sampled output pages rendered | Corrupt-file corpus and comparison of decoder output against Hub's own inspector across shared files |

The site can present a useful local prototype while these parity gates remain open. It must label the affected workflows accordingly; “prototype” is not a Hub compatibility claim.

## Hub settings and profiles

The shared settings source is `MangaConversionSettingsCore.kt`. Its raw defaults are: Manga preset, `AUTO` layout, no white-margin crop, spread splitting on, RTL on, contrast 50, dithering on, `PORTRAIT`, overlap 8%, clockwise landscape rotation, cover included, EPUB color off, extended XTC metadata off, panel mode `OFF`, no full-page overview, keep each chapter's first image whole, diagnostics off, `LEGACY` rendering, Context Peek 0%, enlarge oversized splits on, and minimum screen fill 50%. Rendering and the verified panel subset persist locally. Enabled controls include Panel-by-Panel + Auto Fit, RTL/LTR, Context Peek off/4%, overview, and keep-opening-page-whole. The validated panel profile sends Paged layout, 0% overlap, margin crop off, enlargement on and 50% fill. Other advanced choices stay disabled and labeled prototype.

Selecting the Manga preset changes layout to `PAGED` and enables white-margin cropping. These are not the same state. The verified Japanese manga shortcut is Panel-by-Panel + Auto Fit with overlap 0%; it remains distinct from the Manga preset. Other layout, crop, spread, row-slicing and overlap settings are still prototypes.

The source and output profiles are listed in [DEVICE-CATALOG.md](DEVICE-CATALOG.md). The web dimensions and file profile labels do not certify stock firmware compatibility.

## Implemented format and rendering ports

- `src/tools/xtc.ts` is a browser port of Hub `XtcCodec.kt` and `GrayscaleConverter.kt`, including its legacy switch and all five rendering selections. Twelve checked-in grayscale/page vectors and deterministic complete XTC/XTCH book bytes are generated by compiling those exact Hub source files; the browser tests compare every byte. Regenerate only from the pinned Hub checkout with `scripts/generate-hub-grayscale-golden.sh`.
- `src/generated/hubPanelEngine.mjs` is generated from the pinned Hub `PanelDetectionCore`, page slicing/safe slicing, viewport, Auto Fit, Context Peek, whitespace crop, readable-slice refinement and natural filename-order Kotlin sources. `src/tools/hubPanel.ts` exposes these exact APIs. Regenerate with `npm run test:hub-parity`; the JVM generator and Kotlin/JS build reject a different or modified Hub checkout.
- JVM-vs-Kotlin/JS geometry cases pass. `src/tools/hubGeometry.ts` follows `AndroidPageSource` orchestration around that same engine, and `conversionWorker.ts` calls it for the conversion path. The browser callback mirrors Android's row size/scale bounds, filtered thumbnail, alpha composition, detection reason gates, 1% padded `sourceRegions`, and source offset. A two-pass wrapper lets the pinned Kotlin refiner identify eligible rows and still perform Hub's coverage, area, ordering, and output-count guards. Its 600 × 721 Canvas recovery crop now matches Android `Bitmap`/`Canvas` RGBA and grayscale bytes on one generated inner-gutter fixture, including the first-pass page thumbnail. Local recovery coordinates, mapped source rectangles, and the three Android `AndroidPageSource` frame coordinates match the browser worker. The final XTCH page hashes and complete book bytes also match (apart from current-time metadata). The verified panel subset is enabled; this single recovery fixture does not certify other recovery layouts or disabled panel modes.
- `scripts/test-hub-android-raster.sh` compiles pinned Hub Android page-source and shared geometry against Robolectric's native Android API 35 graphics. It checks `BitmapFactory`, Android Canvas resampling, alpha compositing, default dither, detector coordinates, both recovery reading directions, and a seven-case XTC/XTCH profile/settings writer matrix against browser outputs.
- The former 100,069-pixel difference was measured against the Hub desktop Java2D renderer. The changed browser path now matches Android on the 613 × 1017 X4/XTCH fixture at 0 / 384,000 output pixels; it differs from the desktop Java2D output by 99,102 pixels (maximum shade difference 85). These are separate platform adapters; the Android reference is authoritative for the Android conversion workflow.
- PDF.js core and worker load only when a PDF is processed. For XTC/XTCH/EPUB conversion, rendered PDF pages stream one at a time through the conversion worker; XTC modes skip unnecessary page-PNG encoding, and the temporary PDF canvas is released after each page. The archive-only PDF → CBZ path still holds generated members until ZIP packaging. This lowers peak page-buffer use but does not implement Hub's text-aware/reflow PDF paths.
- EPUB image import follows OPF spine order and local image references. It refuses to silently discard visible text, external resources or unsupported package data.
- Generated EPUB, CBZ and ZIP files remain prototypes until the same synthetic sources are run through the Hub writers and outputs are compared and validated.

## Bounds and cancellation

- Single input file: 128 MiB.
- ZIP/CBZ declared expansion: 256 MiB and at most 1,200 entries.
- Before `fflate` expands ZIP/CBZ/EPUB, preflight verifies the EOCD comment boundary, central-directory count/length, unique bounded names, supported single-disk/non-encrypted entries, local-header agreement, compressed-data and optional data-descriptor bounds, and non-overlapping member ranges. Self-extracting prefixes and ordinary streaming-writer descriptors are accepted; ZIP64 and split-disk archives are rejected. This only hardens archive parsing and does not change Hub conversion algorithms.
- Raster book: at most 300 pages, at most 16 megapixels per decoded input image, and at most 40 megapixels of selected output canvases in total.
- XTC/XTCH output: at most 256 MiB.
- PDF: rendered page PNG buffers share the 256 MiB temporary-data bound.
- Web article extraction: 10 pages, 5 MiB response per URL, 120,000 characters per chapter, 1,000,000 characters total, and 32 MiB EPUB output.

The worker is terminated for cancellation and only dispatches a completed file, so a mid-render cancellation cannot create a partial download. Queued files after a cancelled job remain queued for an explicit next run.

## Parity evidence and next gate

The current tests compare browser grayscale levels, packed page payloads and complete XTC/XTCH files against pinned Hub goldens. The panel harness compiles the Hub Kotlin geometry into Kotlin/JS and compares it with same-source JVM goldens. Robolectric native Android runs the actual `AndroidPageSource`; Chromium then compares source RGBA, transparent-pixel compositing, first- and second-pass thumbnail pixels, final page shades, page bytes, panel order and complete exported books. [TESTING.md](TESTING.md) records the evidence.

Exact raster parity is demonstrated on generated opaque/transparent pages, the seven-frame panel export, and Android second-look inner-panel recovery. `tests/fixtures/hub-android-writer-parity-matrix-v1.json` records seven page-hash and normalized full-book-hash comparisons covering two X3/XTC orders, X4/XTCH settings with both threshold and Hub legacy dithering, X4 Pro/XTCH enlargement, X3 recovery/overview, and X4 first-page preservation. `hub-android-inner-recovery-plan-v1.json` and `hub-android-inner-recovery-plan-ltr-v1.json` pin both recovery orders. The mobile settings UI now exports a file that matches the X4/XTCH Android page hashes and normalized book hash. These cases do not establish every codec or recovery layout, EPUB/PDF/CBZ writer parity, or device-reader compatibility.

## Current workflow coverage delta

| Area | Automated check now present | Remaining parity work |
|---|---|---|
| Device profiles | UI profile and format menu coverage for X3, original X4, X4 Pro, X4 Classic and Picco; X4 Classic and Picco expose only EPUB 2/3 and compression | Output dimensions and file-reader behavior against Hub/device fixtures for each profile; profile selection does not certify stock support |
| Image output formats | Worker exports synthetic image input as XTC, XTCH, EPUB 2, EPUB 3 and CBZ; XTC bytes are inspected, XTCH already has full Hub goldens, and EPUB/CBZ archive structures and ordered image entries are checked | Hub writer output parity, metadata, compression, and reader validation for EPUB and CBZ |
| Compression-only | Synthetic ZIP, CBZ and text EPUB repacks preserve member bytes; EPUB `mimetype` ordering/storage and generic no-expansion fallback are checked | Hub smart-compression thresholds, settings, and size/byte results against Hub manga fixtures |
| Settings | Hub defaults persist; enabled panel subset is covered by Android output goldens for profile, format, order, overview, Context Peek, enlargement and first-page handling | More output goldens for overlap/crop/spreads, row mode, Webtoon and additional recovery geometries |
| Mobile | Chromium exercises portrait/landscape workflows, touch preview swipe/zoom, mobile settings sheet, actual X4/XTCH panel conversion, save/share, queue, background notice and bounds | Physical Android and iPhone behavior; memory pressure, OS process suspension, and interrupted browser restoration |
| PWA | Production Chromium test seeds the previous shell cache, verifies activation clears it, reloads without a network, and checks that book files are not cached; app shell now defers tools and PDF.js until needed | Browser-engine installation/update prompts and iOS Add to Home Screen behavior |

Before enabling a parity-sensitive option:

1. Add synthetic fixtures to the Hub and web test suites, without real books or licensed pages.
2. Run both converters with one exact settings token/profile and deterministic timestamps.
3. Compare source and output page images side by side, assert each split's source rectangle and output order, and validate the real XTC/XTCH/EPUB/CBZ structure.
4. Keep any difference as a failing test until the browser port matches Hub or the Hub owner explicitly changes the reference.

The current environment has the official Kotlin 2.2.20 compiler in `/tmp`, downloaded from the official GitHub release after its archive matched GitHub's published SHA-256. The full Hub `tests/run.sh` completed at the pinned commit from an isolated non-sparse checkout. The apparent missing `desktop/cli/NooirDesktopCli.kt` was a sparse-checkout omission; that path is tracked upstream, so no stale-reference issue was filed. Hub suite and website parity outcomes are recorded in [TESTING.md](TESTING.md). The Hub runner passing does not establish browser decode/resampling or end-to-end rendered-page parity.
