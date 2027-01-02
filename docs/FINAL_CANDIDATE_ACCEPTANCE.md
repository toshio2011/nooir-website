# Website 1.6.8 final candidate acceptance

Candidate: [PR #4](https://github.com/toshio2011/nooir-website/pull/4), branch `codex/nooir-local-companion-relay-fixture-20261215`, current checkpoint `e56963f584f6915686466e4c72f80244351879ef`.

## Implementation and activation status

- **Implemented in source:** optional same-origin HTTPS owner relay host, `/api/v1` configuration path, built-in single-owner Secure/HttpOnly session and exact-Origin/Host checks, bounded owner device registry, durable relay state and signed-inventory anti-rollback ledger, P-256 signed Plugin Hub inventory verification and device/firmware filtering, authenticated Plugin Hub companion UI, Website permission read/write, firmware action polling/ack, and a mobile-friendly fail-closed state when the owner relay is not provisioned. The synthetic relay remains separately opt-in and loopback-only.
- **Not activated:** the owner service has not been started against real credentials, devices, signed inventory or production TLS. No public deployment or trust activation occurred.
- **Owner inputs still required:** approve the built-in local owner principal; provide generated owner login secret/hash; approved reader identities/public keys and capability values; canonical signed inventory/envelope immutable URLs, trust SPKI/key ID and explicit device/firmware mapping; private HTTPS origin/certificate and local DNS trust rollout; and storage/retention/backup values. Website code owns session/origin validation, capability enforcement, signature verification and durable ledger adapters. See [deployment instructions](LOCAL_RELAY_DEPLOYMENT.md).
- **Physical acceptance still required:** device pairing/revocation, file grants/receipts/retries, Plugin Hub actions, restart recovery, Android/iPhone local-network access, and firmware runtime policy on each supported hardware revision. Fixture tests are not physical acceptance.

## Existing browser and conversion evidence

- Android API 35 x86_64 and ARM64 references passed on [run 51234942164](https://github.com/toshio2011/nooir-website/actions/runs/51234942164).
- Mobile WebKit passed on [run 51234942028](https://github.com/toshio2011/nooir-website/actions/runs/51234942028); its mobile row conversion, offline PWA, plugin/resource and Android candidate checks passed.
- The exact published implementation at `efb0092` had relay/client tests **14/14**, TypeScript and production build passing. The current work adds an owner `/api/v1` flow and Website-session permission read, so that old evidence does not validate these changes.
- On checkpoint `7152a50`, relay/client tests passed **16/16**, the owner-enabled production build passed, the narrow mobile Device Workspace E2E passed **1/1**, and a synthetic HTTPS process smoke test returned Website root **200** and unauthenticated Plugin Hub **403**. These are software/fixture results, not device acceptance.
- Current adapter implementation adds synthetic signed inventory, durable anti-rollback and login/session route tests; focused relay/session/plugin tests passed **25/25**. Exact-head WebKit [run 52453931329](https://github.com/toshio2011/nooir-website/actions/runs/52453931329) and Android API 35 x86_64/ARM64 [run 52453931298](https://github.com/toshio2011/nooir-website/actions/runs/52453931298) passed on `210951b`.
- Previously accepted Chromium conversion and row evidence remains **6/6**. No conversion implementation was changed in this owner-relay work.
- At `e56963f`, Pages-path validation [run 53335561215](https://github.com/toshio2011/nooir-website/actions/runs/53335561215) passed unit tests, production build, direct `/#help` refresh, project-path JS/CSS loading, offline app shell, update lifecycle and artifact upload. The deploy job was skipped by design.
- Exact-head mobile WebKit [run 53335561189](https://github.com/toshio2011/nooir-website/actions/runs/53335561189) passed mobile layout, row conversion, offline PWA, plugin/resource workflows and Android candidate checks. Exact-head API 35 Android raster/compression [run 53335561203](https://github.com/toshio2011/nooir-website/actions/runs/53335561203) passed both x86_64 and ARM64. Existing quality thresholds and renderer were unchanged.
- PR #6's commit is included in PR #4 via `7ddde9d`; its focused resource tests passed **9/9**. The PR #6 WebKit failure [run 53315974714](https://github.com/toshio2011/nooir-website/actions/runs/53315974714) was from its older source base; the same checks pass on the later PR #4 source. PR #6 has not been closed or merged.

## Known conversion limitations and WebKit skips

The cited WebKit run retained two skips, both still acceptance limitations:

1. Canvas JPEG encoded-byte equality is runtime-specific; WebKit covers decode and smart-mode selection while the byte-exact encoder assertion is Chromium-only.
2. X4 Pro alternate-rendering export combinations still require Android reference acceptance.

Do not claim universal raster equality outside the accepted Android profile/reference matrix. The unrelated recovery X3 XTC overview normalized book-hash mismatch remains tracked separately; its page hashes matched, and it must not be “fixed” by changing raster output without writer evidence.

## Physical interoperability checklist

For each model/revision and firmware build, record identity, approved capabilities, operator/date and actual browser/device:

- Pair from a fresh one-use challenge; verify origin-bound proof, exact identity, capability scopes, expiry and revocation.
- Verify signed inventory provenance, device-compatible filtering, exact plugin/version/catalog digest, permission read-back, queued action identity tuple, firmware ack and fail-closed behavior when policy is disabled.
- Exercise file grant exact-size/digest checks, receipt acknowledgement, identical retry, changed-body conflict, expiry, network interruption and process restart.
- Validate same-origin HTTPS and private-network access in Android Chromium and physical iPhone Safari, including certificate trust, local-network permission and background interruption.
- Confirm built-in reader Web UI/manual download/share works when the owner relay or trust is unavailable. Do not perform firmware writes/recovery without their separate model-specific approval.

Release integration readiness requires current exact-head browser/build evidence and owner review. Software implementation, fixture integration, simulator acceptance and physical acceptance must remain separate statuses.
