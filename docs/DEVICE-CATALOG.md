# Nooir website device catalogue

Nooir Hub canvas dimensions and format profiles follow MihonNooir v1.0.22, commit b5edb30235bdf7bb431b03434e708ee856158dbb, especially `NooirDeviceProfiles.kt` and `docs/DEVICE_PROFILES.md`. Canvas dimensions describe output geometry; they do not establish panel resolution, stock format compatibility, or firmware install support.

`src/deviceCatalog.ts` is the website's single numeric canvas-profile source. The conversion worker reads these dimensions directly, and UI labels derive their displayed dimensions from the same entries. Android parity tests compile Hub's `NooirDeviceProfiles.kt` and `ExportFormats.kt` and compare profile dimensions and format allowlists; conversion matrices then compare Android page levels with worker output. Do not add separate per-worker device dimensions.

| Device | Hub canvas | Hub output profile | Browser firmware installer | Transfer note |
|---|---:|---|---|---|
| XTEINK X3 | 528×792 | XTC, XTCH, EPUB 2/3, CBZ | Candidate, disabled pending first-install and recovery acceptance | Wi-Fi needs compatible Folio Nooir / CrossPoint firmware and its server |
| Original XTEINK X4 | 480×800 | XTC, XTCH, EPUB 2/3, CBZ | Candidate, disabled pending first-install and recovery acceptance | Wi-Fi needs compatible firmware and its server |
| XTEINK X4 Pro | 480×800 | XTC, XTCH, EPUB 2/3, CBZ in the Hub profile; stock compatibility is unverified | Experimental, disabled | XTC/XTCH and Wi-Fi require compatible firmware |
| XTEINK X4 Classic | 480×800 | EPUB 2/3 stock profile; XTC/XTCH only in experimental CrossPoint profile | Experimental, disabled | No accepted custom firmware transfer route |
| BOOX Picco | 480×800, 235 PPI | EPUB 2/3 stock profile; XTC/XTCH only in experimental CrossPoint profile | Experimental, disabled | Stock file hand-off through BOOX Tiles or supported USB/SD |

The app describes hardware capabilities conservatively and separates output profiles from stock firmware guarantees. X4 Pro, X4 Classic and Picco are not labeled as publicly supported custom-firmware devices. Hardware claims beyond the listed display, input and platform profile must be confirmed against device-owner documentation before the catalog is treated as a full hardware specification.
