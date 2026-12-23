# Local relay deployment and owner provisioning

The consolidated candidate evidence, known limitations, WebKit skips and physical interoperability checklist are in [Website 1.6.8 final candidate acceptance](FINAL_CANDIDATE_ACCEPTANCE.md).

## Optional private development relay

The supported local launcher is `npm run dev:relay`. It starts the existing Vite middleware over HTTPS on `127.0.0.1`, generates a temporary simulator identity and local development CA, and removes those private keys when it exits. It does not bind the LAN, accept physical readers, or make firmware operations available. No Windows Hub, account with a paid cloud provider, or external book upload is required.

The relay state file survives process restarts at `~/.nooir/dev-relay/relay-state.json` by default. POSIX directory/file modes are set to `0700`/`0600`; on Windows it remains under the current user's profile, whose ACL should remain private. To choose another local path, set `NOOIR_DEV_RELAY_STORE` before launch; keep the parent directory private and back up or delete this file only while the relay is stopped. It can contain synthetic transfer data, queued grants and receipts. Do not point it at a shared or synchronized folder.

The browser must explicitly trust the temporary development CA printed at launch. Trust it only for this local session. The fixture's Website and device authentication inputs are synthetic; the relay integration tests provision them directly. The launcher does not establish a real Website account session or enroll a reader. Mobile UI tests run in supported mobile browser emulation against the Website; the loopback simulator itself is not a phone-accessible service.

## Owner-managed deployment after acceptance

There is no production relay deployment path in this repository yet. `/api/v1` remains disabled in the Website client, and the local relay is development-only. An owner may enable a production host only after accepting the Website session, trusted HTTPS transport, device pairing/revocation, signed Plugin Hub inventory, and physical device acceptance contracts.

When those gates pass, the minimum deployment should use the owner's existing HTTPS Website origin and an owner-controlled durable filesystem or equivalent storage already available to that host. The browser and relay routes must be same-origin. A separate paid service or desktop Hub is not required by the Website protocol.

Owner provisioning must supply all of the following through the existing secure owner configuration process; never commit tokens, private keys, account data, or device files:

1. **Origin and session:** the exact HTTPS origin, secure same-origin account cookie/session verification, CSRF protection, and account-to-device pairing/revocation state. A Website account can operate only devices explicitly paired to that account.
2. **Device identity and trust:** the device identity and public key established by the accepted pairing flow, firmware version, and the verified capability set. Never infer compatibility from processor identity or accept legacy unauthenticated LAN calls.
3. **Durable relay state:** a private, persistent storage location with atomic replacement/transaction semantics, restart recovery, capacity monitoring, backup/restore procedures, and owner-controlled retention. Preserve grant expiry and idempotency records through restart.
4. **Plugin inventory:** the authenticated signed inventory from Folio Nooir's provider, including exact plugin ID, version, catalog digest and declared capabilities. Do not seed production inventory from Website-local data. Remote mutation stays unavailable while firmware `RuntimePolicy` is closed.
5. **Activation:** keep production endpoints fail-closed until the owner has reviewed the integrated exact-head contract tests and accepted physical device results. Revoke account or device pairing to cancel queued grants/actions and clear corresponding permissions.

Before activation, validate the merged firmware PR #101 grant consumer against the durable relay for matching identity, retry after restart, expiry, changed-body conflicts, verified upload receipts, and revocation. Repeat Plugin Hub acceptance only after PR #102 is integrated and its signed inventory/action lifecycle is enabled by firmware policy. The existing manual file download/transfer fallback remains available when the relay or device contract is unavailable.
