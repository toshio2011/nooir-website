# Device Communication Contract Proposal

**Status:** Master has accepted the 1.6.8 manual-handoff boundary and the Sync ownership split: Website owns local staging/recovery UX; firmware owns trusted routes and authoritative persistence. This proposal still does not authorize or define live firmware endpoints. The website makes no live reader API calls or writes.

**Updated:** 2026-12-10

## Website client implementation status (draft only)

`src/devices/sessionProtocol.ts` now has a transport-independent, strict parser and mock-testable state machine for the illustrative `nooir-device-session/1` envelope. It checks challenge binding/reuse/expiry, origin binding, externally verified proof for any future owner-approved transport, short-lived capability grants, local forget state, and reconnect by fresh challenge. Legacy HTTP/WebSocket trust is rejected before pairing. No token is persisted. No production transport or firmware endpoint is implemented, and the mock path is explicitly simulated. This schema is a website proposal; Master/C3 must accept or replace it before interoperability work. Device-side pairing revocation remains a contract requirement, not an implemented client operation.

`src/devices/syncProtocol.ts` contains a bounded `nooir-sync/1` staging validator (100 entries, 32 KiB per payload, 256 KiB per batch), request-bound complete acknowledgments, explicit conflicts, opaque cursors and checksum-bound transfer checkpoints. `src/devices/localSyncJournal.ts` adds browser-local IndexedDB draft persistence and cursor-stale rejection. Import/export remains manual; these pieces do not perform network requests, firmware persistence or live transfers. Firmware routes and authoritative cursor/outbox persistence remain firmware-owned integration work.

`src/devices/mockSyncPeer.ts` is test-only in-memory integration: it exercises idempotent retry, revision conflict reporting and stable acknowledgments without network/storage access. It does not model device persistence, cursor durability, or transfer byte streaming; those require Master/C3's accepted server/device contract.

## Why an owner decision is needed

The audited Folio Nooir, CrossPoint and CrossInk web servers expose local plain HTTP APIs without authentication, and upload uses plain `ws://`. Their broad CORS response does not authenticate a device or make an HTTPS-hosted PWA able to use mixed-content HTTP/WebSocket routes. UDP discovery is unavailable to ordinary web pages. A browser transport, pairing flow and device identity have to be chosen together before the website can enable reads or writes.

The current website Device Adapter is a mock only. Saved addresses are labels for a user-selected firmware profile and are not evidence of device identity. Browser-local Bookshelf edits and journal fields are synthetic data; the live API stays disabled.

## Proposed design principles

1. **Trusted transport before API access.** The PWA must connect through an owner-approved, browser-supported secure transport. CORS changes alone are not sufficient. Do not weaken browser mixed-content, certificate or local-network restrictions.
2. **Explicit pairing and revocation.** A user must intentionally pair the selected reader, and the reader must confirm pairing locally. Pairing produces a short-lived, scoped credential bound to that device identity and browser origin. Users can see and revoke pairings from the device UI. Never place a credential in a URL, analytics event, log, service-worker cache or conversion output.
3. **Authenticated identity, not processor inference.** Every session identifies the firmware family, model, board revision, firmware version and API schema. A challenge-bound proof must bind those claims to a device-held key. A CPU/chip identifier, IP address, hostname, user-selected profile or unsigned status response must not establish compatibility.
4. **Capabilities are explicit and per operation.** The device returns versioned capabilities such as `files.list`, `files.write`, `book.metadata.read`, `book.metadata.write`, `reading.state.read`, `reading.state.write`, `reading.stats.read`, `todo.write`, `settings.read` and `settings.write`. The website intersects these with reviewed firmware-profile support. Missing, unknown or mismatched capabilities fail closed.
5. **Local data stays local.** Book files, covers, personal reviews, ratings, collections, notes, export data and pairing credentials must not leave the browser except when the user explicitly transfers a selected book to a paired device. Do not send book or reading details to telemetry. Do not cache device responses or private files in the PWA service worker.
6. **Bounded, recoverable operations.** Lists are paginated; writes have size limits, content hashes and operation identifiers; file collisions default to reject; interrupted writes discard partial files or expose an explicit recoverable state. A successful byte count is not completion without a receiver acknowledgement and post-write verification.

## Transport options for C3/master to choose

| Option | Website position | Open questions |
|---|---|---|
| Reader-owned same-origin web UI | Supported manual fallback now. Opening the reader’s own `/files`, `/settings` or `/library` page avoids hosted-page cross-origin reads. | It does not integrate the hosted PWA or provide a paired session. Keep it as the fallback even after a new API exists. |
| Device-hosted secure API with pairing | Candidate if firmware can establish a browser-trusted HTTPS endpoint and an authenticated local pairing flow. | Certificate trust and renewal on a small device, `.local` name validation, Android/iOS local-network prompts, revocation, browser support, and API origin/CSRF protection need a demonstrated design. Self-signed TLS or permissive CORS is not enough. |
| Reviewed local companion/relay | Candidate fallback if a device cannot host browser-trusted HTTPS. It would need a small, audited, user-installed local component that authenticates the device and exposes a narrow loopback API to the PWA. | Installation burden, platform and mobile support, loopback origin policy, updates, privilege boundary and signing ownership. This is not currently implemented. |
| Plain HTTP or plain WebSocket from the hosted PWA | Rejected for live operations. | Mixed-content, network-adversary and unauthenticated-device risks remain even if CORS headers are changed. |

The owner should select one transport path, or explicitly keep manual handoff as the supported browser flow. The website should not implement experimental local-network browser permission workarounds before that decision.

## Proposed discovery, identity and capabilities shape

After transport trust and pairing are accepted, a read-only handshake could return a versioned object similar to:

```json
{
  "schema": "nooir-device-session/1",
  "apiVersion": "1.0",
  "device": {
    "deviceId": "opaque-device-id",
    "family": "folio-nooir",
    "model": "x4",
    "boardRevision": "board-revision",
    "firmwareVersion": "1.6.8",
    "buildId": "firmware-build-id"
  },
  "proof": {
    "challengeId": "one-time-challenge-id",
    "keyId": "device-public-key-id",
    "signature": "challenge-bound-proof"
  },
  "capabilities": [
    { "name": "files.list", "version": 1, "maxPageSize": 100 },
    { "name": "book.metadata.read", "version": 1 },
    { "name": "book.metadata.write", "version": 1 },
    { "name": "reading.state.write", "version": 1, "dateKey": "YYYYMMDD-or-zero" }
  ],
  "status": {
    "batteryPercent": null,
    "storageTotalBytes": null,
    "storageFreeBytes": null,
    "observedAt": "device-monotonic-or-trusted-time"
  }
}
```

This example is illustrative only. The key enrollment and proof format need a cryptographic review. Optional status fields stay `null` when unsupported; the device must not fabricate battery or storage values. The response must not include passwords, Wi-Fi credentials, tokens, or unrelated configuration secrets. CrossPoint and CrossInk currently share a status `firmwareFamily` value, so that field cannot be used alone to distinguish them. Folio's audited status response does not provide a stable firmware-family field.

The website adapter would consume exact `family`, `model`, `boardRevision`, firmware/API version, proof result and capability set. A saved profile is a preference only. Unknown combinations receive no write capabilities.

## Proposed API safety semantics

- Require an authenticated paired session and a per-operation capability for every request. Use short-lived tokens, explicit origin binding, anti-CSRF protection and a way to revoke credentials. Do not let a public website origin acquire device secrets without an explicit pairing step.
- Read endpoints expose bounded pages and stable continuation cursors. Return a revision/ETag so the UI can invalidate stale file/library views and detect updates made by the reader UI.
- Partial updates take only named editable fields and a revision precondition. An operation identifier makes retries idempotent. Never send a whole stale object back to the device.
- File upload is size-bounded, destination-bounded, content-hash checked, and rejects an existing destination unless the user explicitly chooses a firmware-supported replacement action. The device acknowledges verified size/hash after its storage write. The web UI can cancel; firmware owns cleanup of partial writes and cache invalidation.
- File operations honor one SD writer at a time. Move/delete and overwrite semantics must be documented per exact firmware capability. The device UI remains authoritative if a capability is absent or the file listing becomes stale.
- A transfer queue retains only metadata until the user selects the local file and confirms a paired-device destination. Queue metadata and private paths stay in browser storage; actual bytes are read only during the user-initiated transfer. Never upload books to a Nooir server.
- WebSocket use, if retained, must authenticate the pairing/session and validate the origin, destination, filename, declared size and content hash. Delimiter-based framing is not an authenticated protocol. HTTP and WebSocket paths must share collision, cleanup and acknowledgement rules.
- Settings writes use a versioned schema and a reviewed key allowlist. In particular, credentials such as `koPassword` must not be emitted through a generic settings response to the hosted website. Fonts, wallpapers and other file uploads require their own capability and limits.

## Bookshelf, journal and settings ownership

The pinned Folio implementation stores title, author and synopsis as reader-side metadata overrides; it does not rewrite the book container. Reading state uses `New`, `Reading`, `On Hold`, `Finished`, integer progress, and device date keys where `0` means no trusted date. Partial updates must preserve current page, reading positions, session counters and aggregate day history unless the user explicitly invokes the existing reset action.

The audited device API does not expose rating, favorite, tags, collections or personal review fields. Until C3 adds and versions an accepted storage contract, these remain private browser-local overlays and must be visibly distinguished from reader metadata. Reading clips/notes and personal journal exports follow the same local-only rule unless a future API explicitly owns their model. Device-reported stats and To-Do data can be read/written only under their advertised capabilities.

Settings controls are displayed only when the exact paired API version exposes an allowlisted, typed capability. The website must never present unsupported custom font, wallpaper, sleep-screen or status-bar controls as functional.

## Acceptance sequence proposed

1. C3/master review and select the transport, pairing, trust-anchor ownership, identity proof, revocation, origin and API version plan.
2. Publish the firmware-side API and capability contract, including error semantics, pagination, partial updates, file transfer acknowledgement, size limits, collision/overwrite behavior, cache invalidation and supported browser matrix.
3. Build a firmware emulator/mock server implementing the accepted contract; test unknown identity, invalid proof, expired/revoked pairing, missing capability, stale revision, partial upload, collision, disconnect and retry.
4. Verify Android Chromium and iOS Safari/WebKit behavior; record physical-device validation separately from browser emulation.
5. Only after those gates pass, enable narrowly scoped read-only operations, review their data retention, then separately gate writes and transfers. Firmware flashing and production resource distribution remain governed by their existing independent acceptance gates.

## Requested owner decisions

- Which secure browser transport should be the supported target: device-hosted trusted HTTPS, a reviewed local relay, or manual firmware-UI handoff only?
- Who owns device identity key enrollment, trust-anchor rotation and pairing revocation?
- Can C3 define stable model/revision and API-version fields for Folio, CrossPoint and CrossInk without using processor identity?
- Should ratings/reviews/tags/collections/clippings remain website-local, or should a future firmware-owned schema be proposed?
- Which telemetry/status fields may be read, and what retention is allowed for locally saved connection and queue metadata?

Until those decisions and browser tests are accepted, live device reads, writes, uploads, downloads, settings changes and metadata changes remain disabled in the hosted site.
