# E-reader companion: device API and browser boundary

**Status:** source audit plus mocked connection slice. No firmware branch was modified, and the website does not send requests to a reader.

## Pinned references reviewed

- [Folio Nooir](https://github.com/toshio2011/folio-nooir) at `ecdcecc6cb1e0ba13879494039ae4e7558a49900`: `src/network/CrossPointWebServer.cpp`, `WebDAVHandler.cpp`, embedded `FilesPage.html`, `BookMetadataOverridesStore`, `BookStateStore`, `RecentBooksStore`, and `ReadingStatsStore`.
- [MihonNooir](https://github.com/toshio2011/mihon-nooir) at `b5edb30235bdf7bb431b03434e708ee856158dbb`: `docs/SEND_TO_DEVICE.md`, `docs/WIFI_TRANSFER.md`, Android `NooirUpload.kt`, profile catalog and desktop `DesktopReaderTransfer.kt`.
- [CrossPoint Reader](https://github.com/crosspoint-reader/crosspoint-reader) at `68d2bc00c167d9f02d485093dff67446fdb1e9c4`: `docs/webserver-endpoints.md`, its status/API routes and WebDAV handler.
- [CrossInk](https://github.com/uxjulia/CrossInk) at `d53849e1c620b7d600d9fe02b544fdf1534d4f51`: `src/network/CrossPointWebServer.cpp`, `WebDAVHandler.cpp`, `docs/webserver.md`, and `docs/nearby-file-transfer.md`.

## What the firmware already provides

| Profile | Device-owned pages / routes | Capability and identity limits |
|---|---|---|
| Folio Nooir | `/files`, `/library`, `/stats`, `/settings`, `/fonts`, `/todo`; `/api/status`, `/api/files`, `/download`, `/upload`, `/mkdir`, `/rename`, `/move`, `/delete`, `/api/book`, `/api/library`, `/api/library/cover`, `/api/stats`, `/api/stats/export`, `/api/settings`, `/api/todo`, font and network APIs; WebDAV on HTTP and binary upload over WebSocket port 81 | `/api/status` reports version, IP, network mode, RSSI, free heap, uptime and the X3/X4 board name. It does not report battery or SD capacity and has no stable `firmwareFamily` field in this snapshot. `/api/library` is the recent-books shelf, not a paginated full-card index. The full file API is the separate directory view. |
| CrossPoint Reader | `/files`, `/settings`, `/fonts`; common status, file, upload, folder, rename/move/delete, WebDAV and WebSocket routes | Current status can report `firmwareFamily=crosspoint`; it does not establish authenticated hardware identity. Its audited web routes do not provide Folio's `/api/book`, `/api/stats` or `/api/library` models. |
| CrossInk | `/files`, `/settings`, `/fonts`; common status, file, upload, folder, rename/move/delete, WebDAV and WebSocket routes; also status-bar and plugin APIs | Its audited `FirmwareIdentity.h` also sets `firmwareFamily` to `crosspoint`; the status field cannot distinguish CrossInk from CrossPoint. Its routes do not provide Folio's book, bookshelf or journal API. |
| Unknown / stock | Open only the device's own page if it advertises one | Do not infer compatibility from a CPU name or an output-device profile. Unknown firmware gets no API capability claims. |

All three implementations run their file server only in File Transfer / Calibre Wireless modes. They use local plain HTTP (port 80); the binary upload WebSocket is plain `ws://` on port 81. The current firmware sources call `enableCORS(true)` for the HTTP server. Their guides state that the service has no authentication and should be used only on a trusted private network. These endpoints are not credentials or a secure pairing protocol.

Folio Nooir's `/api/book` edits a sidecar metadata override (`path`, `title`, `author`, `synopsis`) and editable reading state (`status`, `progress`, `startDate`, `finishDate`); it does not rewrite EPUB/XTC containers. The existing enum is New/Reading/On Hold/Finished. The update path touches editable fields and preserves the accumulated session counters. `action: reset` is a separate destructive action that resets book state and recent reading progress; the website must require explicit confirmation before ever exposing it.

The actual Folio pages provide a narrower baseline than the companion mock models: `LibraryPage.html` displays recent-book rows and fetches covers through `/api/library/cover?index=…`; it has no cover replacement, paginated full-library index or bulk editor. `StatsPage.html` provides per-book title/author/status/progress/start/finish/synopsis fields, a calendar/history view, book/session summaries and JSON export. `ToDoPage.html` uses add, update, completion toggle, priority toggle, up/down ordering, delete and clear-completed actions. The companion mirrors those task controls locally. Cover replacement, ratings, favorites, tags, collections, reviews, clippings and notes remain browser-only because this audited web API has no write routes for them.

`/api/stats` combines day aggregates and per-book states; `/api/stats/export` returns that same snapshot. The current handler emits at most the latest 90 daily rows although the device store can retain up to 730. The To-Do API has add/update/toggle/priority/delete/move/clear-completed actions. The audited API does not model tags, collections, favorites, personal reviews or ratings; those must not be invented as device fields. Dates are device date keys, with `0` meaning unset/untrusted clock, not arbitrary UTC timestamps.

Reader settings come from the typed `getSettingsList()` allowlist in `src/SettingsList.h`, and `/api/settings` serializes only entries with public keys. The companion's synthetic Folio profile now uses the same theme/font/sleep-screen choices and default values for its exposed controls, plus typed line spacing, margin, alignment, embedded EPUB style, reader dark mode, hyphenation and status-bar examples. The sleep-screen setting currently has seven public choices (Dark, Light, Custom, Cover, None, Quick Resume and Page Overlay); device-only settings and secret fields such as `koPassword` are not included. The source keeps a legacy Noto Sans enum value but resolves it to Serif after the embedded font was removed; the website labels and disables that no-op option. Actual device settings remain unavailable in the hosted companion until pairing and exact capability/version validation exist.

MihonNooir's Android Send to Device preflights `/api/status`, validates profile, filename and destination, checks the destination for collisions, then posts the file with streaming multipart HTTP. It waits for the receiver acknowledgement and applies an upload size guard; a completed byte count alone is not success. The audited Windows path similarly re-lists the destination and verifies size. The device-owned file manager prefers its WebSocket upload protocol and falls back to multipart HTTP. The WebSocket `START:<filename>:<size>:<path>` delimiter protocol rejects an existing file and deletes incomplete transfers; the HTTP overwrite behavior varies by firmware revision. WebDAV LOCK/UNLOCK are compatibility stubs, not full Class 2 locks. A new website transfer client must reuse these guards and bind its overwrite semantics to an exact firmware profile.

## Why the hosted page currently hands off to firmware UI

- The official site and PWA run on HTTPS. Browsers block hosted HTTPS pages from fetching a local reader's plain-HTTP API as mixed content; wildcard CORS does not remove that block. Without CORS, custom WebDAV methods/headers would also require a successful browser preflight.
- A `ws://` connection from an HTTPS page is mixed content. The firmware's UDP discovery listener is not available to normal website JavaScript. Manual IP or local-hostname entry is the usable browser fallback today.
- The reader's own HTTP page is a top-level navigation and uses same-origin requests internally. Opening its File Manager/Settings/Bookshelf is therefore the safe fallback; the website does not read its response or claim a connection.
- Service-worker offline mode does not grant LAN access. iOS Safari/WebKit and Android Chromium require separate validation for any future local-network permission behavior. This workspace has no physical iPhone or reader acceptance.

The website's shared profile registry, local address book, firmware-page links and synthetic `DeviceAdapter` are deliberately not live transport implementations. The mock returns generated status/file examples, and a separate in-memory model supports a 5,000-entry paginated file-management fixture. It never makes a device request and it stores no uploaded files. Saved address/label/profile records stay in local storage; no book, password, or device API response is saved.

## C3 / master integration needed before live browser management

The website's proposed transport, pairing, identity, capability and operation-safety contract is documented separately in [DEVICE_COMMUNICATION_CONTRACT_PROPOSAL.md](DEVICE_COMMUNICATION_CONTRACT_PROPOSAL.md). It is a request for C3/master review, not an accepted firmware API or a website implementation.

The development branch records this handoff for the device/API owner:

1. Choose a browser-compatible trust/transport plan for a hosted HTTPS PWA to a local, resource-constrained reader. Resolve HTTP mixed content, origin restrictions, local-network permission prompts, iOS Safari, and authentication together; a permissive CORS header alone is not a security plan.
2. If any cross-origin API remains, replace the current broad CORS policy with an explicit, reviewed origin/authorization model and test preflight, WebDAV and WebSocket Origin handling. Do not treat CORS as authentication.
3. Publish a versioned, common device capability schema with exact family, model, firmware/API version, capability list and optional status fields. CrossInk and CrossPoint cannot be separated using the current `firmwareFamily` field. Add battery/storage fields only when firmware can report reliable values.
4. Preserve file-cache invalidation, SD single-writer ownership, interrupted-upload cleanup, collision/overwrite behavior, book metadata sidecars, date keys, reading positions and history. Book-container metadata editing remains a separate local-file workflow.

No C3 firmware patch is included in this website checkpoint. Until the owner accepts the trust boundary and versioned API contract, production device API calls, direct transfer, settings writes and metadata writes stay disabled. The built-in reader UI and manual save/transfer paths remain available.

## Next implementation gates

1. Add mocked transfer progress/cancel/retry events, stale listings, connection loss and capability mismatch; preserve fail-closed behavior.
2. Reuse the profile adapter for the website's local Nooir Tools → simulated destination workflow. The converter now computes bounded 256 KiB SHA-256 chunk hashes over the output Blob before adding the metadata-only demo queue item; this is an integrity snapshot only, keeps no payload copy, and sends no bytes. Direct upload remains gated on C3 acceptance.
3. When the API contract is approved, add a bounded paginated file client, read-only Bookshelf/Journal views, then partial metadata updates that preserve all non-edited device state.
4. Add live file writes, transfer retry/overwrite and settings only against an approved firmware API emulator. Require verified device/firmware identity and per-operation confirmation for destructive actions.
