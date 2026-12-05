# Device Toolkit upstream audit

**Audited:** 2026-12-05  
**Purpose:** identify reusable browser tooling and device-specific constraints before building more USB toolkit features. This audit does not approve firmware writes, recovery or live network operations.

## Sources and licenses

| Upstream | Pinned revision inspected | License | Relevant implementation |
|---|---|---|---|
| [CrossPoint Tools](https://github.com/crosspoint-reader/crosspoint-tools/tree/e8acfab0af37f9a2bbb7976967d6a8c9c80cbea7) | `e8acfab0af37f9a2bbb7976967d6a8c9c80cbea7` | MIT, SoFriendly | `src/lib/flasher.js`, `src/pages/install/FlashTools.jsx`, `src/pages/DebugPage.jsx`, `src/lib/flasher.test.mjs` |
| [Xteink Flasher](https://github.com/crosspoint-reader/xteink-flasher/tree/2b09cb43f4ae5e6aadb73a3470961ac5475c548b) | `2b09cb43f4ae5e6aadb73a3470961ac5475c548b` | MIT, Dave Allie; archived | `src/esp/EspController.ts`, `src/esp/OtaPartition.ts`, `src/app/debug/page.tsx` |
| [CrossInk](https://github.com/uxjulia/CrossInk/tree/d53849e1c620b7d600d9fe02b544fdf1534d4f51) | `d53849e1c620b7d600d9fe02b544fdf1534d4f51` | MIT, Dave Allie and CrossPoint Reader organization | device Web UI, `docs/webserver-endpoints.md`, `scripts/debugging_monitor.py`, its tests |
| [Espressif esptool-js](https://github.com/espressif/esptool-js/tree/a07ee045faff038e485492b8ee6d426eae38fcae) | source revision `a07ee045faff038e485492b8ee6d426eae38fcae`; website dependency `0.7.1` | Apache-2.0 | Web Serial ESP ROM/loader transport and image utilities |

No CrossPoint Tools or CrossInk source implementation was copied during this audit. The website's `esptool-js` dependency is pinned in its npm lockfile and its package license is Apache-2.0. `src/installer/partition.ts` already labels its diagnostic partition signatures as reference-only and cites the CrossPoint Tools revision. If source reuse begins, retain the upstream license and add source-specific attribution in a third-party notices file.

## Findings

### CrossPoint Tools

- The browser flasher distinguishes full installs, OTA app updates, model-specific boot-region repair, stock-firmware downloads and device-specific port/baud settings. It documents locked-USB and button-to-bootloader behavior separately for device families.
- Partition inspection reads and parses the on-device table, then compares the **complete** layout with named signatures. A matching CPU/chip is not treated as a model match. X3, X4, X4 Pro and the CrossPoint KO fork have different table signatures and installation paths.
- The debug implementation has table, OTA-data and app-slot readers; full flash backup uses bounded 1 MiB chunks with an MD5 check and up to three retries. Its full-flash flow hardcodes 16 MiB. The recovery UI can rewrite bootloader/partition/OTA metadata and restore all flash; those flows are deliberately not reusable as general Nooir plans.
- The site includes a USB serial monitor with selectable baud, bounded retained text, clear/download and auto-scroll. It also includes a **reset signal control** and can store captured logs in `sessionStorage` for an issue form. The website should not copy that reset control or silently persist device logs. The monitor's visible controls do not offer filtering or a pause mode.
- CrossPoint's custom 256-byte serial read protocol has per-packet acknowledgements, MD5 validation and retry handling because larger esptool-js reads reportedly stalled on its tested USB-Serial-JTAG boards. That is implementation-specific evidence, not a universal ESP read protocol.

### Xteink Flasher

- This archived MIT project describes itself as a personal CrossPoint fork. `EspController` requests a narrow USB vendor/product filter, uses `esptool-js`, reads the partition table at `0x8000`, and hardcodes a 16 MiB flash read/write and X3/X4 app offsets by default.
- Its OTA-data viewer parses sequence, state and CRC; it can dump complete flash and app partitions. The checked-in implementation does not provide an independent recovery contract for Picco or every hardware revision. The fixed defaults cannot be generalized to S3 devices.
- The repo is useful for the older browser/OTA UI structure and license-compatible ideas, but its archived state and fixed layout defaults make it unsuitable as a device catalog or write-plan authority.

### CrossInk Inky and device web interface

- The CrossInk installation guide describes its `inky.crossink.dev` USB browser installer, version selection/downgrade, model choice, USB-locked-device SD update and device-specific recovery directions. Those are user workflows; the checked-out CrossInk repository is firmware plus the **reader-hosted** web UI rather than a standalone general-purpose browser flasher.
- The hosted UI exposes plain local HTTP (port 80), upload WebSocket (port 81), UDP discovery (port 8134), WebDAV and file/settings endpoints. It has useful status/file/settings workflows, but the endpoints are not a trusted authenticated API for a hosted HTTPS PWA. Browser UDP discovery is unavailable, HTTPS-to-HTTP/WebSocket requests are restricted, and changing CORS alone would not authenticate a reader. Keep the device UI as a manual fallback while the master/C3 transport proposal is pending.
- `scripts/debugging_monitor.py` is a desktop Python/pyserial utility with selectable baud, text filtering/suppression, colored logs, memory graphs and an interactive command path. It is not a read-only browser serial console. Any web port should omit command input, cap memory, redact structured secrets, and make the user review sanitized exports.
- Firmware and SD resources have model-specific install paths. The repo's model descriptions and `partitions.csv` cannot establish compatibility with Folio Nooir builds or other device revisions.

### Nooir Website boundary

- Existing `readOnlyDiagnostic` reads the serial-connected chip family, probes flash size from the attached flash ID, and only then reads and hashes the partition table. Unknown flash-size tokens stop before table access; there is no fixed 16 MiB default. The diagnostic does not write flash. The chip name only participates after a full table signature and selected profile are checked. The USB serial console uses Web Serial receive-only, supports five baud rates, pause/filter, line-buffered redaction and bounded sanitized downloads; its transport is mock-tested but has not been physically accepted.
- The `NOOIRBK1` backup core creates local integrity containers from bounded byte streams and an exact-range mock/approved read-only interface. It checks detected flash bounds and recognized model/profile matches for individual partition packages. It is not connected to a USB backup UI, does not persist chunks, authenticate provenance or restore data. No cross-device read/write plan is inferred.
- The esptool write adapter remains behind `ApprovedInstallPlan`; there are currently no public accepted plans. No backup writer, restore action, downgrade, reset selector or recovery write is exposed by the Website.
- USB Serial is not available in iOS Safari or typical Android browsers, and port opening can reset some boards. A serial console must warn before opening, never claim phone support, and never send bytes or toggle reset lines.
- Full flash images and partition dumps can contain Wi-Fi credentials, device identifiers, reading data and other user-specific bytes. A backup needs local-only handling, exact detected flash bounds, a checksum sidecar, incomplete-read detection, and explicit “do not share” guidance. It must not be placed in PWA caches or analytics.
- A partition table is not sufficient to distinguish every device or board revision. Before enabling writes, owners must provide a verified identity tuple and reviewed plan for flash size, table location, protected regions, boot strategy, exact output artifact, recovery entry, and physical post-write/readback acceptance. Single-slot Picco must remain separately gated from dual-slot devices.

## Roadmap gates

| Area | Next safe work | Acceptance before live write/recovery |
|---|---|---|
| Detection and partitions | Expand fixture-backed, read-only parsing and exact table/flash-bound checks; report unknown layouts without offering a target. | Per-device and board-revision identity agreement from owners; physical capture fixtures for each revision. |
| Debug | Implement a read-only USB serial view with baud, pause/filter, bounded logs and sanitized local download; omit reset and command sending. | Mocked stream/error tests, supported-browser matrix, physical owner validation of the serial reset/boot-mode effect. |
| Backups | Design sidecar metadata, SHA-256, model/layout/size binding, local-only save and interruption recovery. Keep personal data/settings and SD-card archives as separate workflows. | Physical flash-boundary verification; backup/restore round-trip on each supported board; encrypted/unique data handling accepted. |
| Firmware update/downgrade | Keep signed artifact review and manual download independent from flash. Make direction/version/model gates explicit. | Owner-approved per-device plan, signed identity and compatibility contract, write/erase map and rollback/recovery procedure. |
| Post-write verification | Plan readback hash over the exact written range and expected artifact digest. | Demonstrated against interrupted writes and physical device recovery for each exact profile. |
| Recovery | Provide model-specific written guidance and stock asset provenance before exposing controls. | Physical recovery acceptance by master, C3, S3 and Picco owners; never infer recovery from the generic ESP32-S3 family. |

## Coordination needed

The master/C3 device communication proposal is still awaiting review in [website issue #2](https://github.com/toshio2011/nooir-website/issues/2). The Folio repository currently has GitHub Issues disabled. Send device-specific identity, install/backup and recovery decisions through the master integration queue and existing C3/S3/Picco workstreams. Until owners publish those decisions, this Website records plans but does not enable writes or recovery.
