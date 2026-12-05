# Multi-device firmware readiness

**Status:** Website integration preparation only. Manifest authentication, public flashing and firmware distribution remain locked.

## References reviewed

- C3 device-aware OTA contract on `codex/nooir-1.6.8-unified-integration` at `f3003eb9acda7989ea0ed58388a0a69155474937`.
- Master coordination context at `40c627b93a5b9da4056b15c3af9bbfd85290d82d`.
- Website resource distribution remains governed by the separate, corrected C3 `AssetCatalog` contract at `198e4f7a31742481584e4f0c8cdf2850325e514a`.

The C3 OTA contract requires exact device identity and an exact artifact row. Its current filename policy is:

| C3 contract identity | Release artifact | Website selection rule |
|---|---|---|
| X3 and original X4 (shared C3 image) | `firmware.bin` | Keep distinct X3 and X4 catalog choices, but consume only the C3-approved shared image row. |
| X4 Pro | `firmware-x4pro.bin` | Require the X4 Pro row; never fall back to `firmware.bin`. |
| X4 Classic | `firmware-x4c.bin` | Require the X4 Classic row; never fall back to another S3 or C3 image. |
| BOOX Picco | `firmware-picco.bin` | Require the Picco row; never fall back to the C3 image. |

The shared integration source revision is provenance for a release build. It does not identify an interchangeable firmware binary. Each artifact remains bound to its exact device identity, filename, size, SHA-256, partition/layout and bootloader compatibility. The same source revision can therefore publish several device-specific outputs with different bytes, lengths and installation/recovery plans. X3/original X4 sharing `firmware.bin` is the explicit C3 exception defined by its contract, not a rule to apply to other devices.

## Manifest alignment still needed

The C3 OTA contract currently defines a canonical signed payload with `product`, `version`, `channel` and an `assets` array containing device, file, size, SHA-256, minimum bootloader and partition. It does not yet define a common source-revision field or an accepted signing algorithm/key lifecycle. The website's current `manifest.ts` validator is an earlier website-side proposal (`repository`, `tag`, `artifacts`) and is not an adapter for C3's canonical base64 payload envelope. No signed common release manifest or trusted release key is configured here.

Before manifest-authenticated downloads can be enabled, C3, S3/Picco and the release owner need to agree the wire format and signature algorithm, public trust anchor and rotation/revocation process, exact per-target firmware identity, and how one common source revision/build provenance is signed. The agreed manifest must retain independent per-device hashes/sizes and must not permit filename fallback or infer binary interchangeability from matching version/source revision. The site will adapt to that accepted contract rather than publish its older proposal as if it were compatible.

## Installation gates

- Manual GitHub release links are separate from flashing and still do not establish publisher authenticity or first-install suitability.
- Every selected binary must be classified as OTA application, first-install or recovery by the owning device workstream. An OTA application image is not treated as a first-install image.
- Read-only identity and partition diagnostics never rely on processor identity alone. Unknown identity/layouts fail closed and protected stock partitions remain untouched.
- `APPROVED_INSTALL_PLANS` is empty. Device-specific partition offsets, protected areas, boot metadata, recovery steps and physical acceptance remain required for each device family.
- No physical flash, public flashing service or public deployment is authorized by this readiness note.

The public asset map is implemented in `src/deviceCatalog.ts` and exact device/filename checks are in `src/installer/manifest.ts`. The empty trust-key map and absent accepted install plans keep the flashing path locked while the cross-workstream contract is reconciled.
