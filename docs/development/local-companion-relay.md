# Nooir local companion relay fixture

This is an opt-in, simulator-only development endpoint. It is not a production relay or a live-device transport.

## Run

Use Node.js 20+ and OpenSSL 3. From the Website checkout:

```sh
npm run dev:relay
```

The launcher binds Vite and the API to `127.0.0.1`, creates a one-day P-256 test CA, a localhost TLS server certificate, and a simulator key pair in a private temporary directory, then deletes them on exit. POSIX systems use owner-only file/directory modes; Windows relies on the user-scoped temporary-directory ACL. It prints SHA-256 fingerprints, never private-key contents. The browser must explicitly trust the temporary development CA to verify the HTTPS certificate. Remove that trust entry after development. Do not reuse any fixture key or certificate outside simulator tests.

The fixture uses an exact HTTPS loopback origin, exact Host/Origin matching, JSON-only requests, one-use 60-second ECDSA P-256 pairing challenges (SHA-256 over canonical UTF-8 proof bytes; key ID is lower-case SHA-256 of DER SubjectPublicKeyInfo), short-lived scoped bearer sessions, revocation, and no cookies. It persists Sync v1 entity revisions and idempotency receipts using bounded, atomic file replacement. The store is private, limited to 4 MiB, 2,048 entities and 1,024 replay receipts; when full it fails closed. Conflicts retain both the current server payload and the submitted local change for explicit resolution. The simulator suite creates a fresh test CA and simulator key per run and verifies TLS trust, replay, conflicts, restart recovery and interrupted writes.

Development routes:

- `POST /api/dev/v1/pair/challenges`
- `POST /api/dev/v1/pair/sessions` — signed challenge proof; session bearer is returned in the Authorization response header
- `GET /api/dev/v1/device` — requires `device.read`
- `POST /api/dev/v1/sync/changes` — requires `sync.push`, validates the shared `nooir-sync/1` envelope
- `POST /api/dev/v1/session/revoke`

This fixture does not enable the production device channel, production credentials, remote resource installation, firmware writes or public endpoints. A passing fixture test is not physical-device acceptance.

## Website-first and platform constraints

The production Website remains usable without Nooir Hub or a paid hosting service. The local fixture is only for the same development computer; `localhost` on a phone means that phone, not the e-reader or developer workstation. Android and iOS browsers also require user action to trust a private test CA, and their background-service restrictions differ from desktop browsers.

A remotely hosted website connecting to a loopback or LAN relay is a separate origin. It must satisfy secure-context, certificate hostname/trust, CORS preflight, browser local-network permission/private-network access, and mixed-content policy. Safari/WebKit and Chromium versions do not expose identical LAN permissions. The simulator fixture deliberately avoids pretending those browser policies are solved.

Option B remains the preferred production direction: a cross-platform, optional local relay with a separately authenticated and encrypted device channel. It must not make Windows or Nooir Hub mandatory for ordinary Website use. Before production activation, evaluate a native relay package for Android, iOS, Windows, macOS and Linux, certificate enrollment/rotation/revocation and browser-to-relay trust UX. Option C file/manual handoff remains a fallback. Production CA/key custody and relay hosting are separate owner-approved decisions; no production credentials are generated here.

