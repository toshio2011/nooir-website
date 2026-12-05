# Nooir Website Device Toolkit roadmap

**Status:** requirements and safety gates recorded; implementation is incremental.  
**Hardware write state:** locked for every model. No public flashing service is active.

This roadmap records implementation separately from evidence. A feature can be implemented while its validation remains pending; no write/recovery feature is enabled on the strength of code or a simulated fixture alone. Reference sources and licensing are in [DEVICE_TOOLKIT_UPSTREAM_AUDIT.md](DEVICE_TOOLKIT_UPSTREAM_AUDIT.md). The shared browser pairing/transport proposal remains subject to master/C3 review in [issue #2](https://github.com/toshio2011/nooir-website/issues/2).

## Current implementation and validation state

| Capability | Implementation | Validation | Gate before user-facing live action |
|---|---|---|---|
| Device and board detection | **Partial.** Web Serial identifies the ESP chip and reads a partition table. Exact known-table matching checks all entries; chip identity alone is insufficient. Hardware model/revision identity is not authenticated. | Unit fixtures exercise table parsing, known-profile matching, unknown/mismatched profile rejection and bounds. Web Serial transport is mocked. No physical device was tested. | Per-model and board-revision identity proof plus owner-provided revision fixtures. Unknown layouts stay unsupported. |
| Partition inspection | **Implemented for read-only diagnostics.** Shows the detected table and selected-profile mismatch; table/profile definitions remain diagnostic references, not install plans. | Synthetic partition tests and mocked transport pass. No table-location/flash-size acceptance for every board revision. | Validate exact table offset, flash geometry, protected regions and supported label semantics per revision. |
| Boot diagnostics | **Partial.** Chip/table profile and serial text are available. There is no model-aware bootloader/OTA-state/coredump health report yet. | Serial transport and diagnostic parser fixtures only; no physical boot transcript or recovery test. | Define a model/version-specific boot record and validate harmless read paths per board. |
| Receive-only serial debugging | **Implemented locally.** Selectable 115200, 74880, 230400, 460800 or 921600 baud; pause/resume; case-insensitive line filter; 200,000-character bound; ANSI/control cleanup and redaction of common credential, identifier and IP lines; sanitized download. The console has no writer, command input or reset control. Opening a port can still reset a board. | Mocked `ReadableStream` tests cover baud validation, redaction, memory bound, filtering, close and disconnect. Chromium mobile-width flow covers pause/filter/download; screenshot is synthetic. No physical adapter/browser acceptance. iOS Safari and typical Android browsers do not provide Web Serial. | Review redaction against real safe-to-share boot logs, confirm port-open side effects by exact model, validate device/baud matrix physically and keep unsupported mobile UI honest. |
| Firmware downloads | **Implemented separately from flashing.** Manual OTA BIN download and local exact-size/SHA-256 comparison against public release metadata exist. GitHub API checksum comparison is integrity-only, not the C3 signed authenticity contract. | Synthetic release/API cases and wrong-size/hash tests pass. Release-network access and signed public key are not configured in this environment. | C3 must supply the authenticated public manifest, signing key lifecycle and per-device compatibility assertions. |
| Signed firmware verification | **Partial/locked.** Manifest verification code and trust plumbing exist, but no accepted production signing key/manifest is configured; manual download remains available with an explicit lower assurance message. | Synthetic signature/manifest and checksum fixtures; there is no production key or real release acceptance result. | Independent signature verification, key rotation/revocation, immutable release identity and recovery artifact provenance review. |
| Install, update and downgrade | **Locked.** A real esptool-js adapter is behind `ApprovedInstallPlan`; no public device plan is approved. Version/channel selection and manual downloads do not authorize writes. | Adapter tests use mocks for interrupted writes/readback failures; no physical writes have occurred. | Exact model/board/revision target, partition offsets, protected ranges, boot strategy, file identity, user consent, cable/mode guidance and rollback/recovery procedure approved and physically exercised. |
| Full flash backup | **Not implemented.** Requires exact flash-size detection and local artifact/sidecar handling; must not assume 16 MiB. | No flash read or physical backup validation. | Per-device read command/limits, chunk/retry/resume design, exact flash bounds, hash verification, privacy notice and successful physical dump comparison. |
| Individual partition backup | **Not implemented as downloadable backup.** The partition table is displayed only; no NVS, OTA, app, stock or resource partition dump is exported. | Partition parser tests only. No physical partition bytes or hashes. | Per-partition readable/protected classification, exact bounds, low-memory chunking, SHA-256 sidecar, interruption handling and model-specific physical readback. |
| Personal book/reading data backup | **Not implemented for connected readers.** No live device read is enabled. Browser-local Bookshelf and Journal data remain separate from firmware storage. | Synthetic local model persistence and export checks do not validate reader backup. | Accepted device schema, versioned export, private-data handling, restore conflict semantics and no-server/no-service-worker-cache validation. |
| Settings backup | **Not implemented for connected readers.** Browser-local settings are not firmware settings and are not presented as their backup. | Mock/local settings checks only. | Typed capability allowlist, secret-field exclusion, firmware/API version binding and physical restore tests that preserve unrelated settings. |
| SD-card backup | **Not implemented for connected readers.** Manual device UI/USB drive and manual file copy remain fallbacks where device firmware supports them. | No live file API call or card image test. | Secure pairing/transport or user-mediated USB path, single-writer/SD ownership contract, bounded transfer, per-file checksums, cache invalidation and interrupted-transfer recovery. |
| Backup restoration | **Locked.** No flash image, partition, settings, library or SD restore control is exposed. | No restore tests beyond mocked write-engine failure/readback behavior. | Validate input provenance, target hardware/layout/revision, exact size and hashes; dry-run changed/protected ranges; physical round-trip and interrupted-restore recovery. |
| Stock firmware recovery | **Locked.** No generic recovery image or recovery write plan is assumed. Manual device-specific guides remain the fallback. | No stock recovery image was written or physically tested. | Master/C3/S3/Picco owner approval of exact stock artifact, provenance/signature, boot-mode entry, flash plan, preserved partitions, recovery fallback and physical acceptance. |
| Post-write verification | **Partial engine support, locked from users.** Adapter supports range readback after an approved plan; there is no accepted plan to execute. | Mocked readback mismatch tests pass; no device read-after-write evidence. | Read back exact target ranges and compare against verified artifact/expected partition data; test corrupted/interrupted writes and owner-accepted recovery on each revision. |
| Device identity and safe transport | **Proposal only.** No live LAN file, metadata, settings or journal calls. Reader-hosted UI/manual transfer stays the fallback. | Synthetic capability adapter and no-network assertions pass. No firmware pairing server exists. | Master/C3 select trusted transport, pairing, trust-anchor lifecycle, challenge-bound identity, revocation and versioned capabilities; validate Chromium and WebKit, then physical devices. |

## Device-specific plan matrix

No row below is an installation or recovery approval. Same processor family or source revision does not make firmware binaries, offsets, partitions or reset behavior interchangeable.

| Device/profile | Current website state | Required plan and evidence |
|---|---|---|
| XTEINK X3 | Read-only table signature exists; write path locked. | Confirm each board revision, USB-locked variants, flash bounds, first-install vs OTA image, protected data, stock return path and post-write readback. |
| Original XTEINK X4 | Read-only table signature exists; write path locked. | Confirm board/revision identity, actual table variants, OTA/full-install differences, locked USB behavior, preservation and stock recovery. |
| XTEINK X4 Pro | Read-only stock-table reference exists; write path locked. | Confirm larger flash/table and slot capacity, USB bridge/reset behavior, OTA downgrade constraints, boot rollback state, preserved areas and recovery. |
| XTEINK X4 Classic | Device profile exists; direct browser firmware writes remain unavailable. | Owner-approved firmware/UI update path and exact locked-USB behavior; do not infer a flash plan from X4 Pro. |
| BOOX Picco | Read-only stock-table reference exists; write path locked. | Treat the single application slot and vendor factory/safeboot area separately; validate exact stock fallback and protected recovery partitions. Do not apply dual-slot OTA switching or full-image plans from another S3 device. |
| Other ESP32-S3 boards | Unsupported. | Requires a new device/revision profile and full independent acceptance; chip family alone is never enough. |

## Backup data handling requirements

- Keep flash and book/data backup bytes in the browser only. Never send them to Nooir servers, analytics, logs, external archives or PWA caches.
- Flash/NVS dumps may contain Wi-Fi credentials, device identifiers, account material and vendor data. Default to explicit local download, clear “do not share” warnings and user-selected filenames.
- Give each backup a manifest with format/version, created time, exact device model and board revision, authenticated firmware identity if available, flash size, partition table/hash, byte length, covered ranges, per-range SHA-256 and tool revision. Missing identity remains unknown rather than guessed.
- Keep full flash, individual partitions, reader settings, private book metadata/reading state, SD files and SD-card images as distinct backup types. Do not merge these formats or imply that one restores the others.
- Bound RAM, process in chunks, show progress/cancel state, and mark a backup invalid until every requested range and digest completes. Preserve completed chunks only if a documented resume contract proves the same device identity and layout.
- Before restore, compare target identity, board revision, flash size, partition table and protected ranges. Reject unknown or mismatched layouts. Restore is a separate destructive action with explicit review and a proven recovery plan.

## Required implementation and acceptance sequence

1. Keep synthetic/mocked read-only diagnostics and the serial console stable; add per-profile partition fixtures and unknown-layout tests without opening writes.
2. Implement checksummed local backup containers and resumable chunk storage behind a mocked reader. Validate malformed metadata, wrong device/revision, missing chunks, modified digests, low-memory interruption and privacy/cache exclusions.
3. Add real read-only partition/full-flash reads only after owners approve the exact model-specific reader contract and port-open/reset effect. Require flash-size and table-bound verification before reading beyond the table.
4. Coordinate secure device pairing and data/settings/SD backup schema through master/C3; device-origin data stays separate from browser-local companion state.
5. Review signed artifact identity, verified range planning, post-write readback, downgrade policy and recovery before any model-specific flash button can be enabled.
6. Run model/revision-specific physical write, backup/restore, interruption and stock-recovery acceptance. Record each device independently. Public deployment and a flashing service remain a separate approval gate.

## Preserved roadmap tracks

Device Toolkit work does not replace these existing website workstreams:

- [Nooir Tools Hub parity](NOOIR_TOOLS_WEB_EDITION.md): EPUB/CBZ, PDF, compression, settings, raster/writer fixtures, bounded memory and mobile conversion.
- [Companion transport proposal](DEVICE_COMMUNICATION_CONTRACT_PROPOSAL.md) and [companion research](DEVICE_COMPANION_RESEARCH.md): secure pairing, identity/capabilities, local metadata, Bookshelf, journal, files and settings.
- PWA/update behavior and Android/iOS browser coverage: private content excluded from caches, local conversion and physical iPhone validation recorded separately.
- [Resource catalog contract](RESOURCE_CATALOG_CONTRACT.md): catalog stays empty until C3 package/signature/compatibility evidence is accepted.
- Firmware manual downloads remain separate from this toolkit. Public flashing, production resources and public site deployment stay disabled until their independent gates pass.
