# Android API 35 ARM64 reference deltas

These twelve synthetic outputs preserve observed Linux ARM64 Robolectric/Skia results without replacing the x86_64 baseline files. `HubAndroidRasterGolden` selects exact byte goldens only when `os.arch` is `aarch64` or `arm64`; other outputs use the shared baseline. Every comparison remains exact.

Reference environment: MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`, Android API 35 `android-all` build `14663667-2`, Robolectric 4.18.1 native graphics, Java 21, GitHub `ubuntu-24.04-arm`. Decoded source `BitmapFactory` RGBA hashes, panel regions, reading order and recovery source coordinates match across architectures. In runs [49423818265](https://github.com/toshio2011/nooir-website/actions/runs/49423818265), [49424741885](https://github.com/toshio2011/nooir-website/actions/runs/49424741885), and [49425475999](https://github.com/toshio2011/nooir-website/actions/runs/49425475999), 12 of 66 common output files differed. Differences propagate from native raster output into page-level bytes, recovery/export JSON hashes and XTCH books. The manifest records exact file hashes and measured pixel/byte deltas.

These are synthetic architecture-specific references, not physical-device acceptance or browser raster parity. No quality threshold or production renderer changed.
