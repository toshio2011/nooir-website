# Loopback Device API fixture

The approved development API is a simulator-only service for session and Sync integration tests. Start it with `npm run dev:device-fixture`; it binds only to `127.0.0.1`, generates an ephemeral TLS certificate, prints a short-lived pairing code and P-256 public-key pin, and accepts only the exact `NOOIR_FIXTURE_ORIGIN` configured in its environment. The default allowed origin is `https://nooir-website.test`.

The fixture requires trusted TLS, an origin-bound device signature, explicit six-digit pairing, a short-lived in-memory session, and a `sync.write` capability. Its Sync journal is atomic and bounded. To preserve the synthetic device identity and journal across fixture restarts, set `NOOIR_FIXTURE_STATE` to a local path; the journal and development-only identity key are stored with owner-only file permissions. The integration test instead pins the per-run certificate through Node's TLS CA option and deletes its temporary state after use.

Its `/v1/*` endpoints deliberately exercise the Website's current `sessionProtocol.ts` and local `syncProtocol.ts` draft. They do **not** implement Folio PR #67's proposed `/api/v1/*` routes or prove firmware interoperability. Replace the draft mapping only after Master/C3 accept the shared JSON, cursor, snapshot and conflict details.

The fixture handles synthetic records only. The app does not import its client or server into the production build. It does not authorize connections to readers, replace manual handoff, or enable resource installation, file transfer, firmware changes or restoration. Do not point it at personal reading data.
