# Android API 35 ARM64 reference deltas

These five synthetic outputs preserve the observed Linux ARM64 Robolectric/Skia results without replacing the x86_64 baseline files. `HubAndroidRasterGolden` selects these exact byte goldens only when `os.arch` is `aarch64` or `arm64`; all other outputs fall back to the shared baseline. Every comparison remains exact.

Reference environment: MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`, Android API 35 `android-all` build `14663667-2`, Robolectric 4.18.1 native graphics, Java 21, GitHub `ubuntu-24.04-arm`. Source `BitmapFactory` RGBA hashes matched the x86_64 run. The two architectures differed only in the five files listed in `manifest.json` across 59 files common to both outputs.

Evidence: [Actions run 49421353303](https://github.com/toshio2011/nooir-website/actions/runs/49421353303), ARM64 artifact `android-api35-raster-aarch64-9726ae0817a555bc7156be166ccb396a31d10def`. This is a synthetic reference delta, not physical-device acceptance and not a browser parity pass.
