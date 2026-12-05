# Nooir Website Workstream Progress

**Updated:** 2026-12-05 06:46 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** local-only e-reader companion expansion and secure transport proposal

## Current task and development phase

Continue the official website roadmap independently of firmware implementation. The companion now has a shared capability-aware simulated reader API for Bookshelf, reader metadata and reading-state editing, browser-local personal details, Reading Journal/statistics, To-Do, reader settings and a mock transfer queue. Live device API calls and writes remain disabled.

## Completed in this checkpoint

- Expanded the mock device adapter into a shared reader API with typed Folio/CrossPoint/CrossInk capability profiles and fail-closed checks for every supported mock operation.
- Added a 200-entry generated Bookshelf fixture with 40-entry pages, grid/list modes, search, status/collection filters and sorting. The UI renders only the current page; fixture book text and cover art are generated, with no copied book content.
- Added separate forms for Folio-shaped title/author/synopsis metadata overrides and reading status, progress, start date and finish date. Device date keys remain timezone-free, `0` stays unset, and reading position, counters and daily aggregates survive partial edits. Progress reset is explicit and separately confirmed.
- Added browser-local ratings, favorites, tags, collections and reviews. These fields are labeled as local overlays because the audited device API does not own them. Local highlights/notes and To-Do edits are synthetic; Reading Journal includes daily/weekly/monthly/yearly summaries, a calendar, reading history and JSON exports.
- Added capability-labeled sample controls for Folio typography, theme, sleep-screen and status bar settings. Font and wallpaper file management is not represented as functional.
- Added a shared transfer queue with progress, cancel, retry, interruption and collision rejection. No file bytes are persisted or sent; the mock creates a file metadata row only after simulated completion.
- Added an opt-in Nooir Tools handoff to the same local transfer queue. The converted file remains available through the existing download/share path. The UI describes the handoff as metadata-only simulation.
- Added [DEVICE_COMMUNICATION_CONTRACT_PROPOSAL.md](DEVICE_COMMUNICATION_CONTRACT_PROPOSAL.md), an owner-review proposal for secure transport, pairing, authenticated identity, versioned capabilities, privacy, bounded transfers and failure semantics. Linked it from [DEVICE_COMPANION_RESEARCH.md](DEVICE_COMPANION_RESEARCH.md); no firmware API was changed.
- Captured generated mobile review screenshots for Bookshelf and Reading Journal. Existing device manager, Nooir Tools portrait/landscape and converter parity evidence was refreshed by the full Chromium run.
- Updated the WebKit Playwright server command to bypass stale Vite process-lock records while retaining its fixed strict port.

## Latest validation

- `npm run test:all`: passed — **68 Vitest tests**, TypeScript/Vite build, and **27 Chromium browser tests**.
- New Chromium checks pass for Bookshelf paging (200 generated entries), metadata/status/date and local-overlay edits, journal export, settings, no reader requests, and Nooir Tools conversion → simulated queue → cancellation → retry → completion.
- `npm run test:pwa`: passed — 1 Chromium test for shell update, offline reopen and private-content exclusion.
- `npm run test:hub-parity`: passed — 5/5 Kotlin/JS versus JVM geometry tests from pinned MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`.
- `npm run test:android-parity`: passed — 5/5 Android/Robolectric raster tests.
- `VITE_BASE_PATH=/nooir-website/ npm run build`: passed for GitHub Pages path output.
- Full Chromium run still measures exact Android Bitmap/Canvas output parity: **0 / 384,000** page pixels differ. The pinned Hub desktop Java2D comparison remains platform-specific at **99,102 / 384,000** differing pixels (maximum shade difference 85); it is recorded separately and not described as Android parity.
- Screenshots contain only generated data: [mobile Bookshelf](screenshots/nooir-bookshelf-mobile.png), [mobile Reading Journal](screenshots/nooir-reading-journal-mobile.png), [mobile device manager](screenshots/nooir-device-manager-mobile.png), [Nooir Tools portrait](screenshots/nooir-tools-mobile-portrait.png), and [Nooir Tools landscape](screenshots/nooir-tools-mobile-landscape.png). Existing Hub/Android raster and inner-panel recovery screenshots remain in the same directory.
- Local `npm run test:webkit` could not launch because `/tmp/nooir-playwright-browsers/webkit-2388/pw_run.sh` is missing. Current-code WebKit emulation passed in GitHub Actions run [47490442608](https://github.com/toshio2011/nooir-website/actions/runs/47490442608), including supported browser installation and mobile settings-sheet checks. It does not establish physical iPhone Safari acceptance.
- GitHub Actions emitted a non-blocking Node.js 20 deprecation annotation for `actions/checkout@v4`, `actions/setup-node@v4` and `actions/upload-artifact@v4`, which were forced to Node.js 24 on the runner.

## Unpublished changes

Implementation and evidence are published to `codex/nooir-tools-parity` at [`539d75f`](https://github.com/toshio2011/nooir-website/commit/539d75f8847c29819fa325014fdde172c5a7745f). There are no unpublished source changes in this checkpoint. No private archive, credential, real firmware image or copyrighted test book was added.

## Remaining roadmap items and blockers

- **Secure device communication:** the audited firmware APIs still use unauthenticated local HTTP and plain WebSocket. C3/master must review and accept the transport, pairing/trust-anchor ownership, revocation, identity proof and capability contract before the website can add any live read or write path. The hosted site continues to provide firmware-owned UI links as the manual fallback.
- **Identity and compatibility:** Folio lacks a stable family field in the audited status response; CrossPoint and CrossInk share a `firmwareFamily` value. A selected profile, address or processor identity is not sufficient for compatibility.
- **Real file management and transfers:** mock APIs cover paging and queue states only. Authenticated file browse, upload/download, retry, verification, overwrite and settings operations remain gated on the accepted contract and an emulator. The website has not sent a device request.
- **Reading model:** actual Folio metadata override, reading state, stats and To-Do can only be connected after C3 accepts the API trust/versioning gates. Ratings, favorites, tags, collections, reviews and clippings remain local overlays unless their owner accepts a firmware model.
- **Nooir Tools parity:** continue broader Hub image decode/resampling, panel recovery geometries, settings combinations, EPUB/PDF/CBZ writer, compression and complete exported-file validation work. Do not enable controls without golden parity.
- **Mobile/PWA:** continue bounded-memory review for large libraries/conversions, interrupted workflows, update lifecycle and current iOS WebKit CI. Physical iPhone and physical reader acceptance are separate and unavailable in this workspace.
- **Resources and firmware:** production resource catalog remains empty pending C3 package bytes/signatures/trust anchors and compatibility acceptance. Firmware flashing remains locked pending separate device-specific install/recovery approval. Public deployment remains disabled.

## Blockers and workspace issues

- Local WebKit browser download is unavailable in this workspace; the Playwright binary path above is absent. Earlier attempt to fetch the browser returned HTTP 403. The WebKit config now bypasses Vite's stale lock check, but local execution remains blocked by the absent binary. Current WebKit browser validation completed on GitHub Actions; physical iPhone validation is unavailable.
- The browser-based development run displays GitHub releases as unavailable (`Failed to fetch`) in this environment. Release discovery fails closed and manual BIN download remains independently gated by verified metadata.
- No physical reader or iPhone Safari is available. Chromium/Robolectric validation does not establish physical-device acceptance.
- Environment versions: Node 24 LTS, npm 11, Python 3.12 and Git. Dependency lockfile remains `package-lock.json`.

## Dependencies, next steps and decisions

- **C3/master review requested:** choose the secure browser transport path; define pairing, key/trust lifecycle, identity claims, API schema/version, per-operation capabilities and transfer acknowledgement semantics. Review the proposal before any firmware-side work.
- **C3/resource workstream:** keep the accepted AssetCatalog contract in view; no production catalog entries or direct install are added here.
- **Next website work:** add a mock server for the accepted transport contract, then verify unknown identity, invalid/expired/revoked pairing, missing capability, stale revisions, partial transfer, collision, disconnect and retry. Continue BookTools/Hub parity and browser performance work in parallel.
- **Approval requested from user now:** none. Public deployment and physical firmware writes remain separately gated under the existing approvals.

## Source references

- Folio Nooir `ecdcecc6cb1e0ba13879494039ae4e7558a49900`
- MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`
- CrossPoint `68d2bc00c167d9f02d485093dff67446fdb1e9c4`
- CrossInk `d53849e1c620b7d600d9fe02b544fdf1534d4f51`
- C3 AssetCatalog `198e4f7a31742481584e4f0c8cdf2850325e514a`
