# Website 1.6.8 final candidate acceptance

Candidate: Website PR #4, branch `codex/nooir-local-companion-relay-fixture-20261215`, current head `dd56b343c857006944613e11f2fe40c6b7375987`. The tested implementation head is `ec03416cc249dc8b24b1f4fd8c4bb0218c7f7792`; `dd56b34` adds documentation only.

## Deployment and safety boundary

The relay is an optional local development fixture, launched with `npm run dev:relay`. It binds only to loopback HTTPS, uses a temporary development CA and synthetic identity, and persists fixture state privately under the user profile. It does not connect physical readers or provide firmware operations. See [Local relay deployment and owner provisioning](LOCAL_RELAY_DEPLOYMENT.md) for state handling and the owner provisioning checklist.

Production `/api/v1` routes remain disabled. Activation requires owner-provisioned same-origin HTTPS session and CSRF protection, trusted paired device identity/capabilities, private durable storage, the canonical signed Plugin Hub inventory, and firmware plus physical acceptance. Manual download and transfer through the reader's own UI remain the fallback. Do not expose the local fixture to a LAN or public host.

## Validation evidence

- Exact-head Android API 35 raster references passed on x86_64 and ARM64: [run 51234942164](https://github.com/toshio2011/nooir-website/actions/runs/51234942164).
- Exact-head WebKit mobile run passed: [run 51234942028](https://github.com/toshio2011/nooir-website/actions/runs/51234942028). Mobile row conversion, offline PWA, plugin/resource workflows and Android candidate checks passed.
- The focused relay/client suite passed 14/14; `npx tsc -b` and `npm run build` passed on the source integration checkpoint `efb0092`. The subsequent `ec03416` change only records evidence in documentation.
- Previously accepted Chromium conversion and row evidence remains 6/6; no conversion source changed in the permission-read integration.

## Known limitations and WebKit skips

The WebKit run has two intentional skips; they remain release acceptance gaps:

1. Canvas JPEG encoded-byte equality is runtime-specific. WebKit exercises decoding and smart-mode selection, while the byte-exact encoder assertion is Chromium-only.
2. X4 Pro alternate-rendering export parity is not accepted. The skipped style/format combinations still require Android reference acceptance.

No physical reader was connected. These browser and fixture results do not prove live pairing, transfer, plugin permission synchronization or firmware interoperability. Signed provider activation and production transport remain gated.

## Physical interoperability checklist

Before production activation, record device model and hardware revision, firmware revision and identity, accepted capability set, and test operator/date for each device:

- Verify trusted pairing, device identity/capabilities, account ownership, expiry and device/account revocation.
- Verify permission selection and read-back for the exact plugin ID, version and signed catalog digest; confirm empty/revoked consent denies actions.
- Exercise file grant negotiation, upload digest/size verification, receipt acknowledgement, exact replay, changed-body conflict, expiry, disconnect/retry and process restart recovery.
- Exercise signed Plugin Hub inventory and digest-bound action receipt/ack against firmware policy; unknown, stale, mismatched or disabled permissions must fail closed.
- Confirm manual handoff remains usable when relay or trust is unavailable. Do not test firmware writes, recovery or remote installation without their separate approved device-specific plan.

Track software tests, simulator integration and physical acceptance separately. The current Website candidate satisfies the first two only for its synthetic development fixture; physical interoperability is pending firmware integration and owner acceptance.
