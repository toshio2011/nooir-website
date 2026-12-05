# Nooir Website Workstream Progress

**Updated:** 2026-12-05 UTC  
**Branch:** `codex/nooir-tools-parity`  
**Phase:** e-reader companion research and mocked adapter implementation

## Current task and unpublished work

- Audited Folio Nooir, MihonNooir Send to Device, CrossPoint Reader, and CrossInk source. Pinned SHAs, API inventory, transfer behavior, browser limits, and firmware handoff needs are in [DEVICE_COMPANION_RESEARCH.md](DEVICE_COMPANION_RESEARCH.md).
- Added a lazy-loaded Devices workspace with a shared profile/capability registry, locally saved reader addresses, explicit manual profile choice, and links to firmware-owned pages. The page states that it has not connected to or identified a reader.
- Added a strictly synthetic adapter and sample status/file listing. It makes no network call; battery, storage, and capabilities shown there are labeled synthetic. Address validation rejects public IPs, public dotted hostnames, credentials, paths, HTTPS and arbitrary ports.
- Added unit and Chromium checks for local address persistence, profile limits, fixture behavior and absence of device traffic. Fixed two lazy-loading/scroll sequencing issues in existing Chromium tests.
- Updated generated mobile/desktop screenshots and validation notes. All device and book examples remain synthetic.

These changes are on the development branch only. The synthetic adapter currently supports status and listing only. No live device API, file transfer, firmware write, resource distribution or public deployment was added.

## Latest validation

- `npm run test:all`: passed — 54 Vitest tests, TypeScript/Vite production build, and 25 Chromium tests.
- `npm run test:pwa`: passed — 1/1 Chromium lifecycle test for shell update, offline reopen and private-content exclusion.
- `npm run test:hub-parity`: passed — 5/5 Kotlin/JS versus JVM geometry tests.
- `npm run test:android-parity`: passed — 5/5 Robolectric Android golden tests.
- `VITE_BASE_PATH=/nooir-website/ npm run build`: passed for GitHub Pages path output.
- The new device-workspace browser test confirms no requests to the saved reader address, HTTP device APIs or WebSocket are made.
- Android Bitmap/Canvas and Chromium still match exactly on the tested synthetic raster and recovery fixtures. Hub desktop Java2D differs by 99,102/384,000 pixels on its X4 fixture; the documented renderer comparison remains platform-specific.
- Existing WebKit CI emulation passed in Actions run [47480664139](https://github.com/toshio2011/nooir-website/actions/runs/47480664139). It is not a physical iPhone result and predates this device-workspace checkpoint.

## Remaining roadmap items

- **Devices and files:** implement a paginated mock filesystem first, then tested search/sort, create/rename/move/delete, multi-select, collision handling and interrupted transfer queue. Real transports remain disabled until the firmware trust contract is accepted.
- **Bookshelf and journal:** build synthetic fixtures and shared read models before wiring any Folio sidecar, reading-state, stats or To-Do API. Preserve device date keys, position, history and counters. Tags, collections, ratings, favorites and reviews are not present in the audited device API and must not be presented as device-persisted fields.
- **Settings:** add only firmware settings that a versioned capability contract can verify; the current built-in UI links are the supported fallback.
- **Nooir Tools:** continue broader Android recovery geometries and profile/settings combinations, image decoding and render parity, EPUB/CBZ writers, compression and full exported-file validation. Keep options that lack golden parity marked as prototypes.
- **Mobile/PWA:** continue bounded-memory, stale/offline and interrupted-workflow handling and iOS WebKit CI coverage. Physical Android/iPhone acceptance is still separate.
- **Resources and firmware:** reconcile C3 signing, trust, compatibility and provenance. Keep production catalog entries empty, flashing locked and first-install/recovery plans device-specific.

## Blockers and workspace issues

- Hosted HTTPS cannot fetch Folio/CrossPoint/CrossInk's unauthenticated local HTTP APIs or `ws://` upload service. Broad CORS does not fix mixed-content blocking or provide authentication. UDP discovery is not available to website JavaScript.
- The audited firmware web server has no authentication. Before direct device operations, C3/master must choose a browser-compatible transport and trust/pairing model, explicit origin policy, and versioned capability/identity schema. The current status response cannot distinguish CrossInk from CrossPoint; Folio does not expose a stable family field.
- Physical reader and iPhone Safari testing are not available in this workspace. Local Playwright WebKit is still absent at `/tmp/nooir-playwright-browsers/webkit-2388/pw_run.sh`; prior download returned HTTP 403. Chromium and Android/Robolectric runners are available.
- No C3 firmware changes are included. The firmware-side security and identity items are recorded for handoff in the research document.

## Dependencies, next steps and approval

- **Pinned references:** Folio Nooir `ecdcecc6cb1e0ba13879494039ae4e7558a49900`; MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`; CrossPoint `68d2bc00c167d9f02d485093dff67446fdb1e9c4`; CrossInk `d53849e1c620b7d600d9fe02b544fdf1534d4f51`.
- **Cross-workstream contracts:** C3 AssetCatalog `198e4f7a31742481584e4f0c8cdf2850325e514a`; device-aware OTA contract `f3003eb9acda7989ea0ed58388a0a69155474937`; master coordination `40c627b93a5b9da4056b15c3af9bbfd85290d82d`.
- **Next implementation:** expand the synthetic adapter into a bounded, paginated filesystem model and test partial updates, stale listings, connection loss and transfer cancellation; then use it to shape the common file workspace without enabling live network calls.
- **Approval required later:** public deployment and physical firmware writes remain separately gated. C3/master acceptance is required before enabling any live device API or write path; production resources also await the signed package/catalog acceptance gates.

## Evidence

- New mobile device workspace review: [nooir-device-manager-mobile.png](screenshots/nooir-device-manager-mobile.png).
- Refreshed screenshot set and test logs are tracked with this development checkpoint. Device mock, screenshot and conversion fixtures contain no real device response, private book or credential.
