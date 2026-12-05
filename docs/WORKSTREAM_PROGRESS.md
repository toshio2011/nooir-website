# Nooir Website Workstream Progress

**Updated:** 2026-12-05 08:22 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** companion feature expansion, local-only workflows and secure transport review

## Current task and development phase

Continue the companion roadmap and Nooir Hub converter parity independently. Live device operations, public deployment, resource distribution and firmware flashing remain disabled. This checkpoint is published at [`5420c7e`](https://github.com/toshio2011/nooir-website/commit/5420c7e), succeeding branch checkpoint `174afa7`.

## Newly published changes

- Audited Folio Nooir at `ecdcecc6cb1e0ba13879494039ae4e7558a49900`. The report now distinguishes its actual read-only Library cover route, per-book Stats fields, exact To-Do actions and typed SettingsList from website-only data.
- Added bounded, atomic bookshelf bulk editing for author, status, progress, rating, favorites, tags and collections. Selection persists across pages and is limited to 100 books; failed validation or browser storage writes roll the whole edit back.
- Added synthetic paging/filter coverage up to 5,000 books while rendering at most 100 per page. The normal demo stays at 200 generated records.
- Added browser-local cover previews. Input is limited to JPEG/PNG, 8 MiB and 12 megapixels; output is resized to 256×384, capped at 55 KiB, 20 covers and 1.4 MB total encoded data. No cover bytes are sent to a reader or server and book containers are unchanged.
- Completed the audited To-Do mock actions (edit, priority, ordering and clear completed), and added edit/delete for browser-local highlights and notes.
- Corrected simulated Folio SettingsList choices/defaults and added typed controls for line spacing, margin, alignment, embedded EPUB styles, reader dark mode, hyphenation and status-bar display. The firmware's legacy Noto Sans value is labeled as resolving to Serif and disabled. Unknown keys and credential fields are rejected and stripped from restored browser data.
- Refreshed generated mobile screenshots and added unit/Chromium tests for bulk rollback and bounds, large-library paging, covers, journal notes, To-Do actions, settings defaults and no-network behavior.
- Submitted the communication proposal to [integration queue issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7434308933). No master/C3 reply was present at the last check. No firmware branch was changed.

## Latest validation

- `npm run test:all`: **72 Vitest tests, build, and 27 Chromium tests passed** on the current implementation at 08:20 UTC.
- `npm run test:pwa`: **1/1** passed for app-shell update and offline reopen without caching user content.
- `npm run test:hub-parity`: **5/5** passed against pinned MihonNooir `b5edb30235bdf7bb431b03434e708ee856158dbb`.
- `npm run test:android-parity`: **5/5** passed.
- Chromium comparison: Android Bitmap/Canvas vs browser XTCH page remains **0 / 384,000** different pixels. Hub desktop Java2D remains **99,102 / 384,000** different pixels (maximum shade difference 85); this is still unresolved and is not called parity.
- After the final cover-removal and disabled-font-option tweaks, `npm run test`, `npm run build`, and the targeted Bookshelf/Journal/Settings Chromium scenario passed again.
- Screenshot evidence is stored under `docs/screenshots/`; the current Bookshelf capture was visually reviewed and contains generated data only.

## Remaining blockers and incomplete roadmap

- **Device transport:** Folio/CrossPoint/CrossInk still expose unauthenticated local HTTP and plain WebSocket. The hosted HTTPS site makes no live API call. Master/C3 must accept transport, pairing/trust lifecycle, authenticated identity, capability schema and browser behavior before live reads/writes.
- **Real transfer:** No accepted paired API or acknowledgement contract exists. The Nooir Tools handoff remains a clearly labeled metadata-only simulation plus manual output download; device writes, byte verification on-device, partial-file recovery and retry are incomplete.
- **Bookshelf/journal:** the new covers, rating, favorite, tags, collections, reviews and clipping edits are local overlays. Folio has no cover-write, bulk-edit, review or clipping API in the audited source. Synthetic statistics do not represent a connected reader. Calendar navigation and remaining full-settings coverage are ongoing.
- **Converter:** Android inner-panel and writer fixtures pass; the desktop Java2D resampling mismatch above remains. Broader Hub settings/output-format parity and additional writer/compression cases continue.
- **Physical acceptance:** no iPhone, reader or WebKit binary is available locally. The last hosted WebKit emulation run was CI run `47490442608`, before this local cover workflow; it is not physical iPhone validation.

## Unarchived evidence and local environment issues

- No current screenshot evidence is unarchived. Generated mobile screenshots are committed with this checkpoint; no private archive assets or copyrighted book fixtures were added.
- Local WebKit Playwright download remains unavailable (`/tmp/nooir-playwright-browsers/webkit-2388/pw_run.sh` absent; prior browser download returned HTTP 403). Current Chromium and prior CI WebKit evidence remain distinct.
- The browser-based Vite run cannot fetch GitHub release metadata in this restricted environment; installer release discovery fails closed and manual firmware downloads remain separate from flashing.
- Runtime: Node 24.22.3, npm 11.19.1, Python 3.12; dependency lockfile is preserved.

## Dependencies, next steps and approvals

- **Master/C3:** review issue #2 and decide trusted HTTPS vs audited relay vs manual firmware UI only; define pairing/revocation, stable device identity, versioned capabilities and transfer verification/cleanup semantics.
- Continue metadata, journal, cover, settings and large-library parity while firmware work is pending; expand synthetic golden fixtures and update mobile visual evidence.
- Keep real connection/transfer, production resources, firmware flashing and public deployment gated. No user approval is requested at this checkpoint; the transport decision belongs to master/C3 review.
