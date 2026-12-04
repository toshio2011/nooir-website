# Nooir Tools Web Edition

This browser implementation follows the Nooir Hub quick start, converter settings and device profiles at MihonNooir commit b5db30235bdf7bb431b03434e708ee856158dbb. It does not introduce a competing manga panel algorithm. Hub's MIT notice and the MangaPoint MIT notice are retained in LICENSES.

## Implemented in this checkpoint

- Image files and image-only ZIP/CBZ inputs are processed in a Web Worker, one queue item at a time.
- X3 (528×792) and X4 (480×800) output dimensions follow Hub presets. X4 Pro has a compatible-firmware profile; stock compatibility is not implied. X4 Classic and BOOX Picco use the stock EPUB 2/3 profiles in the converter.
- XTC and XTCH page encoding, fixed XTC metadata, plane order, and default Floyd–Steinberg grayscale quantization are ports of Hub's XtcCodec.kt and GrayscaleConverter.kt.
- Output choices: XTC, XTCH, image-based EPUB 2/3, CBZ, and ZIP compression-only. Compression-only preserves each archive member's uncompressed bytes.
- The worker emits first-page previews from completed XTC/XTCH-compatible raster output. The finished-file inspector reopens actual XTC/XTCH bytes, checks every indexed page header and size, and draws bounded thumbnails.
- Activity Queue processes local jobs sequentially and reports each result.
- Web links / novels mode accepts up to 10 direct public HTTPS article or chapter URLs, in the pasted order. It emits text-only, reflowable EPUB 2/3 with a navigable table of contents.

## Settings and behavior carried from Hub

The profile dimensions, output names, basic raster centering, white page background, luminance formula, Floyd–Steinberg default, and relevant XTC/XTCH byte contracts are aligned with Hub. The website also shows the known Hub Manga/Auto/Panel/overlap/enlargement/Context Peek defaults as disabled reference settings until those exact algorithms and behaviors pass browser golden tests.

The current Web Edition does not yet implement local EPUB or PDF import/rendering, manga panel detection and safe spread splitting, Auto Fit and oversized-panel enlargement, Context Peek, full-page overview, chapter metadata import, or the full Hub presets and settings workflow. It does not claim output parity for those paths.

Web URL mode is deliberately narrower than Nooir Hub: pages must expose HTML to an anonymous CORS request. It does not sign in, bypass paywalls, run a site's scripts, discover chapter indexes, or fetch embedded images. A browser CORS denial is a hard stop; use a downloaded EPUB or local book input instead.

## Bounds

- One local file: 128 MiB maximum.
- ZIP/CBZ expanded members: 256 MiB maximum, 1,200 entries.
- Raster book: 300 pages, 16 megapixels per input image, and 40 megapixels in the selected output canvas.
- XTC/XTCH finished output: 256 MiB maximum.
- Finished XTC/XTCH inspection: 128 MiB file, page dimensions at most 8,192 pixels per edge / 8 megapixels per page; six previews at most, each downscaled to 480×800.
- Web extraction: 10 pages, 5 MiB response per URL, 120,000 characters per chapter, 1,000,000 characters per book, and 32 MiB EPUB output.

Limits are enforced before high-cost raster allocation where archive metadata permits. Compressed archives are expanded in the worker; keep inputs within the published bounds.

## Next parity work

1. Port and compare Hub's NooirEpubBook, NooirEpubToXtc, and PDF renderer using the existing shared fixtures.
2. Carry over the exact Hub panel detection, safe slice planning, Auto Fit, Context Peek and full-page preview behavior. Keep these controls disabled until golden output parity passes.
3. Add content-aware chapter/cover/metadata preservation and the full activity/recovery experience.
4. Continue cross-browser checks, especially EPUB output compatibility and Web Serial availability.

The current tests include Hub-derived XTC/XTCH byte vectors, a shared synthetic raster fixture, real worker conversion in Chromium, ZIP compression preservation, actual saved-book inspection, mocked Web Serial reads, and fail-closed installer cases.
