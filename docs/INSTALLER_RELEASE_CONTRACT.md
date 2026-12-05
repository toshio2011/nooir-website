# Firmware release and installer contract

Firmware flashing is intentionally fail-closed. Manual downloads are offered independently of flashing, with a local comparison against public GitHub release metadata when a digest is available. This document records the proposal for coordination with the Folio Nooir C3 owner; it is not a substitute for that owner's signed common manifest or approved device installation plans.

## Canonical artifact names

| Device | OTA filename |
|---|---|
| XTEINK X3 / original XTEINK X4 | firmware.bin |
| XTEINK X4 Pro | firmware-x4pro.bin |
| XTEINK X4 Classic | firmware-x4c.bin |
| BOOX Picco | firmware-picco.bin |

The site distinguishes ota-app, first-install, and recovery artifacts. An OTA application image is never inferred to be a first-install image.

## Proposed common signed manifest

The website's current `src/installer/manifest.ts` tests an earlier website-side schema proposal; it is not yet an adapter for the C3 canonical base64 payload envelope. The C3 device-aware OTA contract on `codex/nooir-1.6.8-unified-integration` defines per-device `device`, `file`, `size`, `sha256`, `minBootloader` and `partition` fields. Its signing algorithm, trust lifecycle, and common source-revision/build-provenance field still require cross-workstream acceptance. See [multi-device firmware readiness](FIRMWARE_MULTI_DEVICE_READINESS.md) for the exact mapping and current gaps. Do not treat the website proposal as the accepted release contract.

The website's trusted key map is empty until the release owners agree on the common manifest and provide an independently trusted public key and key-rotation policy. The current Folio Nooir release does not publish the accepted signed common manifest, so manifest-authenticated installation and flashing remain disabled. A manually saved official release BIN can be checked locally against the API's exact size and SHA-256 digest, when published. This is an integrity comparison against GitHub metadata, not a C3 signature or authenticity proof. The release's SHA256SUMS file is linked for manual use; it is not treated as a signature.

The public download path only accepts the canonical firmware filename for the selected device and an exact official Folio Nooir GitHub release URL. Manual downloads do not select an installation method and are not advertised as first-install or recovery images. The site identifies the image as an OTA application asset unless the signed manifest and owner-approved plan classify it otherwise.

## Device identity and flash gates

- Read-only diagnostics read the ESP chip name and partition table at 0x8000. Chip identity alone never selects a device.
- A selectable model must match an exact known partition table and expected chip family. Unknown layouts and unqualified X4 Classic layouts fail closed.
- CrossPoint partition signatures in partition.ts come from crosspoint-tools commit e8acfab0af37f9a2bbb7976967d6a8c9c80cbea7. These signatures are read-only references, not Folio Nooir write approvals.
- APPROVED_INSTALL_PLANS is empty. Plans must define exact model, chip ID, partition layout, target, protected partitions, boot metadata changes, flash parameters and recovery steps, with owner acceptance and physical validation.
- EsptoolFlashAdapter uses esptool-js 0.7.1. It always sets eraseAll false; the verifier authenticates the manifest and artifact before writing, bounds writes to one approved app partition, reads the bytes back, verifies again, changes any approved boot selector last, and resets only after verification.
- No website control can flash a device while there is no trusted key and no approved plan. The project has not performed a physical write or activated a public flashing service.

## CORS finding and delivery path

The GitHub REST release metadata endpoint responds with Access-Control-Allow-Origin: *, so browser release notes can use the public API. The release asset URL redirects to release-assets.githubusercontent.com; its binary response did not include an Access-Control-Allow-Origin header in the December 2026 check. The release-asset API endpoint also redirects. A browser cannot read those bytes to verify SHA-256, even though a direct link can download them.

The static-compatible path is a same-origin Pages asset mirror populated during an approved release build: fetch public release assets outside the user's browser, verify the signed manifest and all sizes/digests, then publish the manifest and binaries under a versioned `/firmware/<tag>/` path served by the site origin. The browser still verifies the Ed25519 signature and SHA-256 before presenting bytes. This requires no runtime backend or user credential. No mirror or automatic public deployment is enabled in this checkpoint. Direct GitHub downloads are available as a manual convenience, but the browser cannot fetch the redirected bytes for verification under the observed CORS policy.
