# Nooir Website companion relay deployment

This document distinguishes the deployable relay service from owner provisioning and reader acceptance. It does not authorize production activation.

## What is deployable

`npm run serve:owner-relay` serves the built Website and its authenticated `/api/v1` relay routes from one HTTPS origin. It uses the existing relay implementation and Node's HTTPS server; it adds no web framework, paid service, or Windows Hub dependency. The browser sends Website-session requests only to its own origin. The relay keeps device bearer sessions in memory, stores Sync state and transfer/plugin receipts durably, and checks the paired-device registry before Website operations. A device must prove its configured P-256 identity against a one-use, 32-character URL-safe challenge. Device grants are limited to the configured capabilities and expire after 15 minutes. The Website's Plugin Hub companion can read compatible inventory, manage declared permissions, queue digest-bound actions, and refresh receipts; plugin code runs on the reader under its own firmware policy.

The service intentionally fails closed unless `NOOIR_ENABLE_OWNER_RELAY=1` and a private owner configuration module are supplied. Session, CSRF/origin checks, signed inventory verification, compatibility projection and inventory-ledger persistence are Website code; the config contains values only. The local synthetic relay remains separate: `npm run dev:relay` binds loopback only and cannot be used for live-reader acceptance.

## Owner provisioning required before use

The Website implements a private single-owner session authority and the Folio Plugin Hub signature verifier. The owner supplies approved values and a private reader registry; synthetic values or unsigned inventory must never be used to activate `/api/v1`.

Prepare one owner-only JavaScript module (POSIX mode `0600`) with a default export matching this values-only shape. Do not add owner-written callbacks or adapters; do not copy placeholders into a real deployment.

```js
export default {
  expectedOrigin: "https://reader.example.invalid",
  listenHost: "192.168.1.10", // numeric loopback or private/LAN address; wildcard/public binds are rejected
  listenPort: 443,
  tlsCertificatePath: "/owner/private/fullchain.pem",
  tlsPrivateKeyPath: "/owner/private/key.pem",
  distributionDirectory: "/owner/nooir-website/dist",
  storagePath: "/owner/private/nooir-relay/state.json",
  ownerSession: {
    username: "owner-chosen-name",
    loginSecretSha256: "64-hex-sha256-from-create-owner-login-secret",
    pairedDeviceIds: ["accepted-paired-device-id"],
    sessionLifetimeMs: 28800000
  },
  devices: {
    // Identity, key and approved capability values come from the accepted pairing registry.
    "device-id-from-pairing": {
      identity: {
        deviceId: "device-id-from-pairing",
        family: "Folio Nooir",
        model: "owner-validated-model",
        boardRevision: "owner-validated-revision",
        firmwareVersion: "owner-validated-version",
        buildId: "owner-validated-build"
      },
      publicKeyPem: `-----BEGIN PUBLIC KEY-----
OWNER-PROVISIONED-P256-KEY
-----END PUBLIC KEY-----`,
      capabilities: [
        { name: "device.read", version: 1 },
        { name: "plugins.actions", version: 1 },
        { name: "files.grants", version: 1 },
        { name: "files.read", version: 1 },
        { name: "files.write", version: 1 }
      ]
    }
  },
  pluginInventorySource: {
    payloadUrl: "https://catalog-owner-approved.example/<40-character-commit>/inventory.json",
    envelopeUrl: "https://catalog-owner-approved.example/<40-character-commit>/signature.json",
    allowedOrigins: ["https://catalog-owner-approved.example"],
    channel: "stable",
    trustAnchor: {
      keyId: "sha256-of-exact-spki-der-64-hex",
      spkiDerBase64: "owner-approved-p256-spki-der-base64"
    },
    compatibility: {
      "device-id-from-pairing": { deviceId: "firmware-kDeviceId", firmwareId: "firmware-kFirmwareId" }
    }
  }
};
```

Generate the 32-byte high-entropy login secret on the owner machine with `npm run create:owner-login-secret`. Keep the output private; store only its SHA-256 hash in config and enter the secret in the Website login form. Neither value belongs in the repository or browser storage. Login issues a Secure, HttpOnly, SameSite=Strict cookie. The login/logout and mutating relay routes enforce exact `Origin` and `Host`; Website logout revokes the relay principal before expiring the cookie.

Keep all private inputs outside the repository. The module, TLS key, relay state and plugin anti-rollback ledger must be readable only by the relay account. The certificate must be current, match its key, cover `expectedOrigin`, and be trusted by every browser/device that opens the local Website origin. Inventory URLs must use HTTPS, an explicitly allowlisted exact origin, and a path pinned to a full 40-character source commit. The service bounds response sizes, verifies the exact signed bytes and P-256 SPKI key ID, filters by firmware device/firmware IDs, and atomically persists the sequence ledger. Unapproved trust-key changes fail closed.

The verified Plugin Hub projection is loaded when the relay starts. After the canonical signed inventory changes, update the pinned source URLs and restart; the previous sequence/digest ledger is checked before entries are exposed. Firmware still checks the exact catalog digest and its runtime policy before accepting an action.

## Build and start

Use Node.js 24 LTS and the checked-in npm lockfile. Build the Website with the companion controls included, then start the same-origin HTTPS host. Replace the private paths and origin with owner-provisioned values:

```bash
npm ci
VITE_NOOIR_OWNER_RELAY=1 npm run build
NOOIR_ENABLE_OWNER_RELAY=1 \
NOOIR_OWNER_RELAY_CONFIG=/owner/private/nooir-relay.mjs \
npm run serve:owner-relay
```

The service validates the exact HTTPS origin, certificate/key match, certificate dates/host, config/key file permissions, persistent-state path and built `dist/index.html` before listening. It accepts only a numeric loopback, RFC1918/private LAN, or local link address, and rejects wildcard/public binds. It serves the Website and `/api/v1` from the same origin, with TLS 1.2 or later. Keep the relay behind the owner's private network access controls. Use the same exact origin in the Website session cookie policy and device pairing proof.

For Android/iPhone LAN use, do not load the public GitHub Pages origin and expect it to call a private HTTP reader. HTTPS-to-HTTP, private-network access, CORS, DNS rebinding and certificate checks remain browser enforced. Put this Website and relay on one owner-controlled private HTTPS origin reachable by the phone (for example, an owner-controlled LAN DNS name), install/trust its normal certificate through the supported OS/browser mechanism, and open that same origin. iOS Safari may require local-network permission and user-approved certificate trust. No code bypasses these controls. Validate real Android and iPhone devices separately; emulation is not physical acceptance.

## Authorization, revocation and manual fallback

The built-in single-owner session is the Website account boundary. It validates expiry/revocation and derives paired-device IDs server-side; request JSON or browser storage is not authority. Mutating routes require the exact expected `Origin` and `Host`; wildcard CORS is never enabled. Device sessions are short-lived and scoped to the approved registry capabilities. Pairing challenges are one-use and expire after one minute. Device-session revocation cancels its queued grants/actions and clears Plugin Hub permission records. Website logout revokes that principal's pending work and expires the browser cookie.

When a relay or device is unavailable, use the reader's built-in Web UI or the Website's manual download/share handoff. The base Website does not require a Windows Hub, paid cloud, or a relay for local conversion, resource browsing, or manual transfer. Direct reader-to-reader Nearby remains firmware-owned and does not depend on this service.

## Exact remaining inputs and decisions

- **Owner-provisioned values:** owner username and generated high-entropy login secret (only SHA-256 hash in config); paired device IDs; accepted identity fields and P-256 public key per device; approved route capability grants; immutable signed inventory payload/envelope URLs, exact origin allowlist, channel, P-256 SPKI DER and matching key ID; firmware `kDeviceId`/`kFirmwareId` mapping; private LAN DNS name/IP, current TLS certificate/private key, durable-state path, backup and retention location.
- **Owner decision:** approve the built-in single-owner Website principal for optional private relay use, or leave service inactive. Confirm the private HTTPS origin and Android/iPhone certificate-trust rollout. No central account provider exists in this repository.
- **S3/temporary Master:** the canonical product model codes are confirmed as `x3`, `x4`, `x4-pro`, `x4-classic`, and `picco`; Website keeps its stable local aliases and maps them in `folioProfileForWebsiteDevice`. Still needed are each enrolled unit's `deviceId` plus board/build-specific `firmwareId`, the per-firmware capability set, accepted catalog/envelope sources, and signing-key rotation/revocation procedure. Website will not infer compatibility from chip identity.
- **Software adapters:** session/CSRF validation, capability enforcement, signed-byte verification, compatibility filtering, and anti-rollback storage are implemented and tested in Website source. Owner config supplies values and authorization decisions only.
- **Plugin policy:** current firmware policy keeps Plugin Hub mutation/event dispatch disabled in the relevant release. Website can authenticate and read inventory; install/update/enable/disable/remove remain unavailable until firmware accepts them.
- **Physical acceptance:** verify pairing, scoped reads, action queue/ack, restart recovery, revocation and file-grant receipt/retry with each supported model and firmware build. A relay fixture or QEMU result is not physical acceptance.
- **Storage:** owner chooses private filesystem location, backup/retention and restore procedure. Relay state and inventory sequence ledger are operational metadata/receipts and must not enter public Website artifacts.
- **Conversion:** accepted Chromium and Android reference gates remain recorded in [final candidate acceptance](FINAL_CANDIDATE_ACCEPTANCE.md). Two documented WebKit skips remain acceptance limitations: runtime-specific JPEG byte equality and the separately scoped candidate row case described there. Do not claim universal Android raster byte parity beyond the accepted reference/profile matrix.

Do not enable the owner build flag or start the service until owner inputs and acceptance gates above are satisfied. No physical firmware writes, recovery operations, public deployment, or trust-anchor activation are part of this deployment procedure.
