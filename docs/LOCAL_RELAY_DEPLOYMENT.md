# Nooir Website companion relay deployment

This document distinguishes the deployable relay service from owner provisioning and reader acceptance. It does not authorize production activation.

## What is deployable

`npm run serve:owner-relay` serves the built Website and its authenticated `/api/v1` relay routes from one HTTPS origin. It uses the existing relay implementation and Node's HTTPS server; it adds no web framework, paid service, or Windows Hub dependency. The browser sends Website-session requests only to its own origin. The relay keeps device bearer sessions in memory, stores Sync state and transfer/plugin receipts durably, and checks the paired-device registry before Website operations. A device must prove its configured P-256 identity against a one-use, 32-character URL-safe challenge. Device grants are limited to the configured capabilities and expire after 15 minutes. The Website's Plugin Hub companion can read compatible inventory, manage declared permissions, queue digest-bound actions, and refresh receipts; plugin code runs on the reader under its own firmware policy.

The service intentionally fails closed unless `NOOIR_ENABLE_OWNER_RELAY=1` and a private owner configuration module are supplied. The local synthetic relay remains separate: `npm run dev:relay` binds loopback only and cannot be used for live-reader acceptance.

## Owner provisioning required before use

The repository does not contain the Website's production account provider, canonical Plugin Hub signature verifier/trust anchor, a live reader enrollment registry, or an approved physical-device trust bundle. The owner must supply these integrations; synthetic values or unsigned inventory must never be used to activate `/api/v1`.

Prepare one owner-only JavaScript module (POSIX mode `0600`) with a default export matching this shape. The comments identify the inputs that must come from accepted owner systems; do not copy placeholder values into a real deployment.

```js
export default {
  expectedOrigin: "https://reader.example.invalid",
  listenHost: "192.168.1.10", // numeric loopback or private/LAN address; wildcard/public binds are rejected
  listenPort: 443,
  tlsCertificatePath: "/owner/private/fullchain.pem",
  tlsPrivateKeyPath: "/owner/private/key.pem",
  distributionDirectory: "/owner/nooir-website/dist",
  storagePath: "/owner/private/nooir-relay/state.json",
  devices: {
    // Populate only after the model-specific identity/key and capability plan is accepted.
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
  // Must use the owner's real same-origin Secure/HttpOnly session authority,
  // reject expired/revoked sessions, and return only currently paired device IDs.
  async resolveWebsiteSession(request) {
    return ownerSessionAdapter.resolve(request);
  },
  // Must verify the canonical Folio Nooir signed inventory with the accepted
  // trust anchor before projecting the listed fields. Never load an unsigned file.
  pluginInventory: await ownerPluginProvider.getVerifiedDeviceProjection()
};
```

The configuration module can import owner-controlled adapters. Keep all secrets and keys outside the repository. The module, TLS key and persistent state must be readable only by the relay account. The TLS certificate must be current, match its key, cover `expectedOrigin`, and be trusted by every browser/device that opens the local Website origin.

The Plugin Hub projection is loaded when the relay starts. After the canonical signed inventory changes, verify and update the projection, then restart the service; firmware still checks the exact catalog digest and its runtime policy before accepting an action.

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

The host's `resolveWebsiteSession` is the Website account boundary. It must validate an unexpired, non-revoked same-origin session and derive the paired-device list server-side; request JSON or browser storage is not an authority. Mutating Website requests require the exact expected `Origin` and `Host`; the relay never accepts wildcard CORS. Device sessions are short-lived and scoped to the registry's capabilities. Pairing challenges are one-use and expire after one minute. Revoking a device bearer via its authenticated `/session/revoke` route cancels its queued grants/actions and clears its Plugin Hub permission records. The Website `/website/session/revoke` route invalidates that Website user's relay access and cancels its pending grants/actions; the host adapter must also invalidate the browser session. Re-pair/re-enable after revocation requires owner-managed account/device authorization and inventory refresh.

When a relay or device is unavailable, use the reader's built-in Web UI or the Website's manual download/share handoff. The base Website does not require a Windows Hub, paid cloud, or a relay for local conversion, resource browsing, or manual transfer. Direct reader-to-reader Nearby remains firmware-owned and does not depend on this service.

## Remaining acceptance gates

- **Owner inputs:** production Website session/CSRF integration and account pairing/revocation provider; canonical signed Plugin Hub inventory verifier plus trust-anchor/rotation policy; accepted per-device public identities/capabilities; TLS certificate and private local-network DNS/ACL configuration; private durable-storage backup/retention procedure.
- **Physical acceptance:** verify pairing, scoped reads, action queue/ack, restart recovery, revocation and file-grant receipt/retry with each supported model and firmware build. A relay fixture or QEMU result is not physical acceptance.
- **Plugin policy:** Website actions queue to firmware; firmware verifies signed inventory and applies its own runtime policy. If a firmware build keeps Plugin Hub mutation closed, the Website must display failure and retain the reader UI/manual fallback.
- **Conversion:** accepted Chromium and Android reference gates remain recorded in [final candidate acceptance](FINAL_CANDIDATE_ACCEPTANCE.md). Two documented WebKit skips remain acceptance limitations: runtime-specific JPEG byte equality and the separately scoped candidate row case described there. Do not claim universal Android raster byte parity beyond the accepted reference/profile matrix.

Do not enable the owner build flag or start the service until owner inputs and acceptance gates above are satisfied. No physical firmware writes, recovery operations, public deployment, or trust-anchor activation are part of this deployment procedure.
