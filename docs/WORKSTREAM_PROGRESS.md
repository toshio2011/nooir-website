# Nooir Website Workstream Progress

**Updated:** 2026-12-05 08:54 UTC

**Branch:** `codex/nooir-tools-parity`

**Phase:** parity validation and companion persistence hardening

## Current checkpoint

Work continues from published checkpoint [`096af3c`](https://github.com/toshio2011/nooir-website/commit/096af3c). This report covers only the current unpublished changes and remaining work. Browser-local companion state remains separate from connected-reader state; live device operations, production resource distribution, firmware flashing and public deployment stay disabled.

## Unpublished changes

- Book metadata, reading state/dates, personal ratings/tags/reviews, local covers, bulk edits and reading-progress reset now replace bookshelf state transactionally. If localStorage rejects a save, the in-memory book also rolls back.
- Added unit checks for failed writes and reload persistence, plus a Chromium workflow that reloads the app and verifies metadata, explicit start/finish dates, ratings, tags, reviews and local cover bytes survive. Cover removal is checked after reload.
- Added a generous 2-second regression bound around sorted/filtering page requests against 5,000 synthetic books; displayed records remain paginated to at most 100.
- Mobile navigation now closes on Escape and returns focus to its menu button. The simulated adapter has a fail-closed identity/capability test, and Chromium verifies that the companion simulation does not open reader-local HTTP or WebSocket connections.
- Added side-by-side pre-grayscale raster evidence. Desktop Java2D and Android use the same decoded source pixels, full-page crop and 480 × 800 output frame. The first divergence is their platform image sampling: 298,940 / 384,000 pixels differ before quantization, with a maximum grayscale difference of 27. The matching desktop/Android rendered-frame fixtures and machine-readable delta report are in `tests/fixtures/`.
- Clarified in `docs/TESTING.md` that this is an observed backend resampling difference, not exact desktop parity. The browser output matches the Android writer fixture; desktop Java2D parity remains open pending the Hub owner’s target-compatibility decision.

## Latest validation

- Final `npm run test:all`: **75 Vitest tests, production build, and 27 Chromium tests passed**.
- The large-library timing guard was included in that run; targeted bookshelf API tests also passed **16/16**.
- `npm run test:pwa`: **1/1 passed** for app-shell update, offline reopen and private-content exclusion.
- `npm run test:hub-parity`: **5/5 passed** against pinned MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`.
- `npm run test:android-parity`: **6/6 passed**, including the raster-stage diagnostic.
- The X4 XTCH fixture compares browser vs Android at **0 / 384,000 differing output pixels**, identical encoded page bytes and identical complete book bytes apart from the four creation-time bytes. Desktop Java2D vs browser remains **99,102 / 384,000 differing quantized pixels**, maximum shade difference 85.
- One concurrent test attempt was interrupted when the parity generator triggered Vite reload during a Playwright evaluation. The isolated full rerun passed all 27 browser tests.

## Remaining blockers and incomplete roadmap

- **Secure device integration:** issue #2 is awaiting master/C3 review. The hosted HTTPS app does not call local HTTP or plain WebSocket APIs. Companion data shown in the website is synthetic or browser-local; real device metadata, settings and journal writes are not enabled.
- **Book metadata boundaries:** reader title/author/synopsis are simulated sidecar overrides. Ratings, reviews, tags, collections, covers and clips remain browser-local. No EPUB/XTC/XTCH container is rewritten, and Folio has no audited bulk-edit or cover-write endpoint.
- **Converter completeness:** broader device/settings and writer coverage remains. EPUB/CBZ parity, compression choices and less common decoder/rendering paths are still in progress; unverified controls remain disabled or labeled as prototypes.
- **Raster target:** Android/Chromium exact parity is demonstrated for synthetic fixtures. Java2D/Android backend interpolation differs before grayscale/quantization; desktop Java2D output is not byte-equivalent and needs owner acceptance or a dedicated compatibility path.
- **Physical browser acceptance:** no physical iPhone is available. The local WebKit binary remains unavailable (`/tmp/nooir-playwright-browsers/webkit-2388/pw_run.sh` absent; browser download previously returned HTTP 403). Existing WebKit CI emulation is not physical iPhone validation.
- Production resource distribution, firmware writes, live transfers and public deployment remain gated by their existing acceptance requirements.

## Evidence and workspace

- Synthetic raster artifacts now preserve the desktop and Android pre-grayscale render frames, shared source hash and measured stage differences under `tests/fixtures/`. Existing visual review captures remain synthetic; no copyrighted books, private archives or credentials were added.
- Unarchived evidence: none; the new raster measurements are recorded in `docs/TESTING.md`, and the source frames and diagnostic JSON are committed in this checkpoint.
- The local Vite run cannot fetch GitHub release metadata in this restricted environment. Installer release discovery fails closed; manual OTA BIN download and local checksum verification remain independent from flashing.
- Local runtime: Node 24.22.3, npm 11.19.1, Python 3.12. Dependency lockfile and license files are unchanged.

## Dependencies and next steps

- Await master/C3 review of [device communication proposal issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7434308933); keep mocked integration tests and live-operation gates in place until pairing, identity, transport and transfer contracts are accepted.
- Continue the existing EPUB/CBZ writer, compression and remaining Hub settings parity work independently.
- Ask the Hub owner to confirm whether website conversion must also reproduce desktop Java2D output or target Android device output; do not describe the desktop path as exact parity while this is unresolved.
- Keep PWA, mobile layouts and synthetic large-library checks; record physical iPhone validation separately when an approved device/browser is available.
- No user decision is required for the current local-only work. Public deployment and physical firmware writes remain separately gated.
