# Nooir Website workstream progress

**Updated:** 2026-12-05 11:31 UTC

**Branch:** `codex/nooir-tools-parity`

**Phase:** local converter parity, read-only Device Toolkit, and companion integration

## Unpublished changes

- Added [Device Toolkit roadmap](DEVICE_TOOLKIT_ROADMAP.md) as a persistent requirements and acceptance matrix. It separately tracks implementation and validation for diagnostics, partition inspection, serial debugging, signed firmware identity, installation/update/downgrade, full and partition backups, personal data/settings/SD backups, restore, stock recovery and post-write readback. It includes explicit per-device/revision plans for X3, original X4, X4 Pro, X4 Classic, Picco and unsupported S3 devices. All write and restore controls remain locked.
- Added [upstream audit](DEVICE_TOOLKIT_UPSTREAM_AUDIT.md) for CrossPoint Tools, archived Xteink Flasher, CrossInk Inky/device UI and esptool-js. It pins source revisions and licenses, documents relevant backup/debug/recovery behavior, and records why hardcoded offsets/flash sizes and unauthenticated interfaces cannot serve as general website plans. No upstream CrossPoint/CrossInk code was copied.
- Implemented a receive-only Web Serial console with baud selection, pause/resume, filtering, sanitized bounded download and mocked stream tests. There is no command writer or reset control. The mobile Chromium flow is captured using synthetic serial lines.
- Added compression-only repacking for text EPUBs, preserving member payloads and valid EPUB `mimetype` ordering, with a no-expansion fallback for generic archives. Hub smart image compression remains incomplete.
- Posted the raster sampling question to [MihonNooir issue #2](https://github.com/toshio2011/mihon-nooir/issues/2#issuecomment-7437017727) and secure transport/device-plan follow-up to [website issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7437020061). No owner response is recorded yet.

## Latest validation

- Vitest: **82/82 passing** across 16 files.
- TypeScript/Vite production build: **passed**.
- Chromium: **29/29 passing** on an isolated development server, including the mocked mobile serial-console and text EPUB repack workflows.
- PWA shell: **1/1 passing** with `CI=1 npm run test:pwa`, covering app-shell update, offline reopen and exclusion of private user content from caches.
- Screenshot: [synthetic mobile serial console](screenshots/device-toolkit-serial-console-mobile.png). Other tracked screenshots regenerated during browser tests were restored; the established evidence set is unchanged.
- These results cover synthetic fixtures and mocks only. No physical serial adapter, firmware read/write, backup, restore or recovery was used.

## Blockers and incomplete roadmap

- **Device Toolkit:** exact hardware/revision identity, flash geometry, safe model-specific reads, authenticated release manifest and per-device installation/recovery plans are not accepted. Full/partition/data/settings/SD backups and restore are not implemented. Boot diagnostics are partial. Serial port open may reset some readers and needs per-model physical acceptance. All write and recovery operations stay disabled.
- **Hub converter parity:** EPUB/CBZ writer coverage, PDF parity and Hub smart compression are incomplete. The Java2D sampling target question is awaiting the Hub owner; Android/Chromium fixture parity remains the validated device path.
- **Companion:** master/C3 have not responded to issue #2's pairing/transport proposal. Connected-device operations remain disabled; companion Bookshelf and journal data remain browser-local or synthetic.
- **Resources:** production package bytes/signatures and accepted trust/compatibility evidence remain pending with C3; production catalog stays empty.
- **Physical acceptance:** no physical iPhone, e-reader, USB adapter or board-revision validation was performed.
- **Private phone preview:** Cloud Environment exposes SSH port 22 only and no HTTP preview portal. A local build is available, but this workspace cannot issue a private phone-accessible link until port 4173 is exposed as an HTTP preview.

## Unarchived evidence and local environment

- Test outcomes are summarized above and in [validation evidence](TESTING.md); Playwright logs/traces are generated locally and are not a separate retained artifact. The new console screenshot is tracked and contains only synthetic lines.
- Workspace networking is restricted, but npm/GitHub dependencies and current tests are available. No physical device interfaces or HTTP preview portal are present.
- The Device Toolkit roadmap, upstream audit, serial console, archive repack and validation evidence are published on `codex/nooir-tools-parity` in commit `a2852fa33c3cd38fa495d148e4edcf213d0460a0`. No public deployment, production resource distribution or firmware action was performed.

## Next implementation steps

1. Continue EPUB/CBZ writer and smart-compression parity against Hub synthetic goldens; retain Android raster compatibility and keep the Java2D target unresolved until the owner responds.
2. Expand mocked read-only Device Toolkit fixtures for board revisions, partition bounds, malformed tables, disconnects and bounded local backup-container validation. Do not add live backup reads without the device-owner contract.
3. Continue mobile accessibility/PWA checks and companion reliability without adding live LAN operations before master/C3 transport review.
4. Publish this branch checkpoint after source review. The user can evaluate the private phone preview after Cloud Environment exposes HTTP port `4173`.

## Decisions awaiting owners

- **MihonNooir owner:** confirm whether browser conversion should match Android/device rendering or also offer a separate Java2D-compatible path.
- **Master/C3 and device owners:** define trusted transport/pairing and provide exact identity, partition, backup, downgrade and recovery acceptance for each supported board/revision.
- **Environment owner:** expose a private HTTP preview on port `4173` for phone evaluation.

No approval is needed for the current local, read-only and synthetic changes. Firmware writes/recovery, production resource distribution and public deployment remain gated by their independent acceptance requirements.
