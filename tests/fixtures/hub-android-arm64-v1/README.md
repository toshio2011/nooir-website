# Android API 35 ARM64 reference deltas

These eight synthetic outputs preserve the observed Linux ARM64 Robolectric/Skia results without replacing the x86_64 baseline files. `HubAndroidRasterGolden` selects exact byte goldens only when `os.arch` is `aarch64` or `arm64`; other outputs use the shared baseline. Every comparison remains exact.

Reference environment: MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`, Android API 35 `android-all` build `14663667-2`, Robolectric 4.18.1 native graphics, Java 21, GitHub `ubuntu-24.04-arm`. Decoded source `BitmapFactory` RGBA hashes match across architectures. In the latest paired run, 8 of 62 common output files differed. The panel export keeps the same regions and detection order; native raster differences propagate into rendered frames and XTCH container bytes. The manifest records exact file hashes and observed pixel/byte deltas.

Evidence: [Actions run 49422842475](https://github.com/toshio2011/nooir-website/actions/runs/49422842475), ARM64 artifact `android-api35-raster-aarch64-1626ccad57d92c151a0e21b1318ce281b3039930`. These are synthetic architecture-specific references, not physical-device acceptance and not a browser raster parity pass. No quality threshold was relaxed and production rendering was not changed.
