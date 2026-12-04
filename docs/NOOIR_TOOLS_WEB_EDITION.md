# Nooir Tools Web Edition

## Reference and parity rule

MihonNooir is the authoritative converter. This implementation is checked against MihonNooir commit `b5edb30235bdf7bb431b03434e708ee856158dbb` (Android/Windows shared conversion source). Its algorithms, settings, thresholds, ordering, profiles and format contracts take precedence. The web port must not simplify Hub behavior to make browser work easier.

A browser feature is not considered parity complete until shared synthetic inputs produce reviewed side-by-side Hub/browser evidence: decoded page images, panel coordinates and order where relevant, and structural validation of the exported format. XTC/XTCH hand-authored vectors derived from the Hub codec are useful unit checks, but they do not establish full conversion parity.

## Current browser implementation

All local book conversion runs in a Web Worker. The worker processes a queue sequentially; cancellation terminates the active worker and discards partial output. Browser rendering uses OffscreenCanvas and local files. No book bytes are uploaded to a conversion service.

| Workflow | Current status | What is demonstrated | What remains before parity can be claimed |
|---|---|---|---|
| Image / image ZIP / CBZ → XTC or XTCH | Worker prototype; parity incomplete | Android API 35 `BitmapFactory`/`Canvas` Robolectric native-graphics and Chromium match decoded RGBA, composited alpha grayscale, rendered page levels, encoded XTCH page bytes and complete book bytes on synthetic fixtures; Hub's Kotlin grayscale/dither and XTC/XTCH codec vectors match | Wider codec/device/settings fixtures, large-panel thumbnail parity, and Hub CBZ/archive metadata and compression behavior remain unverified |
| Image / image ZIP → EPUB 2/3 or CBZ | Implemented prototype; parity incomplete | Archive structure and ordered browser output smoke checks | Hub-derived EPUB/CBZ goldens, EPUB validation and device-reader compatibility comparison |
| Image-only EPUB → XTC / XTCH | Partial import | Local OPF spine order, image resources and safe rejection of text/remote resources are tested | Complete Nooir Hub EPUB import/rendering behavior, metadata/chapter preservation and matching Hub output |
| PDF → XTC / XTCH, EPUB or CBZ | Partial raster path | Synthetic two-page PDF renders locally, retains page order, produces inspectable XTC; malformed PDF fails without output; 300-page/40-megapixel limits are enforced | Hub PDF workflow comparison, text/reflow behavior, output raster comparison, PDF feature matrix and reader validation |
| ZIP compression-only | Basic browser repack only | A synthetic member's uncompressed bytes remain identical | Hub smart-compression policy/settings and byte/size comparisons against the same fixture |
| Web links / web novels | Browser-limited text EPUB | Explicit anonymous HTTPS pages that permit CORS can be fetched in listed order | Hub extraction parity and site-specific functionality; browser restrictions remain a hard limit |
| Manga panels, rows, spreads, Auto Fit, Context Peek, overview, enlargement | Hub geometry and the Android inner-panel recovery callback are integrated in the worker; panel controls remain disabled | Exact Kotlin/JS geometry results, Android detector coordinates/order, a seven-frame Android-vs-worker XTCH file match on the shared panel fixture, and a Kotlin callback test proving Hub's exact second-look eligibility and coverage guards remain authoritative | Android recovery-thumbnail raster parity still needs side-by-side pixel and coordinate goldens; test more layouts, overlap, sparse pages, resize/crop thresholds, per-panel Auto Fit, Context Peek and preview behavior before enabling controls |
| XTC / XTCH finished-file inspection | Narrow structural inspector | Actual saved files are parsed with bounds checks and sampled output pages rendered | Corrupt-file corpus and comparison of decoder output against Hub's own inspector across shared files |

The site can present a useful local prototype while these parity gates remain open. It must label the affected workflows accordingly; “prototype” is not a Hub compatibility claim.

## Hub settings and profiles

The shared settings source is `MangaConversionSettingsCore.kt`. Its raw defaults are: Manga preset, `AUTO` layout, no white-margin crop, spread splitting on, RTL on, contrast 50, dithering on, `PORTRAIT`, overlap 8%, clockwise landscape rotation, cover included, EPUB color off, extended XTC metadata off, panel mode `OFF`, no full-page overview, keep each chapter's first image whole, diagnostics off, `LEGACY` rendering, Context Peek 0%, enlarge oversized splits on, and minimum screen fill 50%.

Selecting the Manga preset changes layout to `PAGED` and enables white-margin cropping. These are not the same state. The recommended Japanese manga shortcut is Panel-by-Panel + Auto Fit with overlap 0%; it is integrated as a worker-only prototype, and its controls remain disabled until broader Android end-to-end parity is proven.

The source and output profiles are listed in [DEVICE-CATALOG.md](DEVICE-CATALOG.md). The web dimensions and file profile labels do not certify stock firmware compatibility.

## Implemented format and rendering ports

- `src/tools/xtc.ts` is a browser port of Hub `XtcCodec.kt` and `GrayscaleConverter.kt`, including its legacy switch and all five rendering selections. Twelve checked-in grayscale/page vectors and deterministic complete XTC/XTCH book bytes are generated by compiling those exact Hub source files; the browser tests compare every byte. Regenerate only from the pinned Hub checkout with `scripts/generate-hub-grayscale-golden.sh`.
- `src/generated/hubPanelEngine.mjs` is generated from the pinned Hub `PanelDetectionCore`, page slicing/safe slicing, viewport, Auto Fit, Context Peek, whitespace crop, readable-slice refinement and natural filename-order Kotlin sources. `src/tools/hubPanel.ts` exposes these exact APIs. Regenerate with `npm run test:hub-parity`; the JVM generator and Kotlin/JS build reject a different or modified Hub checkout.
- JVM-vs-Kotlin/JS geometry cases pass. `src/tools/hubGeometry.ts` follows `AndroidPageSource` orchestration around that same engine, and `conversionWorker.ts` calls it for the conversion path. The browser callback now mirrors Android's row size/scale bounds, filtered thumbnail, alpha composition, detection reason gates, 1% padded `sourceRegions`, and source offset. A two-pass wrapper lets the pinned Kotlin refiner identify eligible rows and still perform Hub's coverage, area, ordering, and output-count guards. Canvas downsampling has not yet been compared pixel-for-pixel to Android `Bitmap`/`Canvas`, so the recovery feature remains a prototype and user controls remain disabled.
- `scripts/test-hub-android-raster.sh` compiles pinned Hub Android page-source and shared geometry against Robolectric's native Android API 35 graphics. It checks `BitmapFactory`, Android Canvas resampling, alpha compositing, default dither, detector coordinates and exported XTC/XTCH page/book bytes against browser outputs.
- The former 100,069-pixel difference was measured against the Hub desktop Java2D renderer. The changed browser path now matches Android on the 613 × 1017 X4/XTCH fixture at 0 / 384,000 output pixels; it differs from the desktop Java2D output by 99,102 pixels (maximum shade difference 85). These are separate platform adapters; the Android reference is authoritative for the Android conversion workflow.
- The browser PDF path uses PDF.js, rasterizes each page to the chosen device canvas, and preserves the PDF's page order. It does not implement Hub's text-aware/reflow PDF paths.
- EPUB image import follows OPF spine order and local image references. It refuses to silently discard visible text, external resources or unsupported package data.
- Generated EPUB, CBZ and ZIP files remain prototypes until the same synthetic sources are run through the Hub writers and outputs are compared and validated.

## Bounds and cancellation

- Single input file: 128 MiB.
- ZIP/CBZ declared expansion: 256 MiB and at most 1,200 entries.
- Raster book: at most 300 pages, at most 16 megapixels per decoded input image, and at most 40 megapixels of selected output canvases in total.
- XTC/XTCH output: at most 256 MiB.
- PDF: rendered page PNG buffers share the 256 MiB temporary-data bound.
- Web article extraction: 10 pages, 5 MiB response per URL, 120,000 characters per chapter, 1,000,000 characters total, and 32 MiB EPUB output.

The worker is terminated for cancellation and only dispatches a completed file, so a mid-render cancellation cannot create a partial download. Queued files after a cancelled job remain queued for an explicit next run.

## Parity evidence and next gate

The current tests compare browser grayscale levels, packed page payloads and complete XTC/XTCH files against pinned Hub goldens. The panel harness compiles the Hub Kotlin geometry into Kotlin/JS and compares it with same-source JVM goldens. Robolectric native Android runs the actual `AndroidPageSource`; Chromium then compares source RGBA, transparent-pixel compositing, final page shades, page bytes, panel order and complete exported books. [TESTING.md](TESTING.md) records the evidence.

Exact raster parity is demonstrated on two synthetic source fixtures, including transparent RGBA and a seven-frame panel export. It does not establish every codec, scaled panel-analysis thumbnail, Android's second-look inner-panel recovery, every settings combination, full image/PDF/EPUB workflows, or device-reader compatibility. Those paths remain incomplete until they have their own shared fixtures and side-by-side evidence.

Before enabling a parity-sensitive option:

1. Add synthetic fixtures to the Hub and web test suites, without real books or licensed pages.
2. Run both converters with one exact settings token/profile and deterministic timestamps.
3. Compare source and output page images side by side, assert each split's source rectangle and output order, and validate the real XTC/XTCH/EPUB/CBZ structure.
4. Keep any difference as a failing test until the browser port matches Hub or the Hub owner explicitly changes the reference.

The current environment has the official Kotlin 2.2.20 compiler in `/tmp`, downloaded from the official GitHub release after its archive matched GitHub's published SHA-256. The full Hub `tests/run.sh` completed at the pinned commit from an isolated non-sparse checkout. The apparent missing `desktop/cli/NooirDesktopCli.kt` was a sparse-checkout omission; that path is tracked upstream, so no stale-reference issue was filed. Hub suite and website parity outcomes are recorded in [TESTING.md](TESTING.md). The Hub runner passing does not establish browser decode/resampling or end-to-end rendered-page parity.
