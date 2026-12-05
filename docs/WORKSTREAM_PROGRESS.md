# Nooir Website workstream progress

**Updated:** 2026-12-05 23:04 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** Hub archive writer parity improved; local backup inspection UI and mobile/PWA validation continue

## Latest checkpoint

- **Current task:** continue converter parity, mobile/PWA reliability and companion work without waiting on firmware-side contracts.
- **New implementation:** replaced the CBZ/EPUB/compression-only DEFLATE path with pinned Pako 2.2.0 and ZIP32 framing that emits Hub-compatible data descriptors. The PNG scanline repacker now also uses Pako's level-9 zlib output, matching the pinned Android `DeflaterOutputStream`. EPUB `mimetype` remains first and stored. Kotlin goldens pin compressed member hashes; Pako attribution and MIT/Zlib notices are recorded.
- **Validation:** `npm test` **135/135 across 22 files** before the UI-only change; Hub CBZ/EPUB goldens pass; synthetic output matches **4/4 CBZ** and **45/45 EPUB** raw compressed members and all five archive sizes. Pako raw-DEFLATE hashes match **15/15 Android candidates at three levels**; lossless PNG bytes now match **3/3** Android candidates, and all **36/36** selected-image CBZ/EPUB archive sizes match the pinned Android outputs. The earlier 48-test Chromium run had **47 passes** and one stale size-golden failure; after refreshing image/archive goldens, the focused smart-compression E2E passed **2/2**. The production build, mobile backup inspector E2E **1/1**, and offline PWA shell test **1/1** passed. Mobile-discard memory run: 100 synthetic PDF pages in **11.2 s**, document heap **19.8→54.5→19.0 MiB**, process-tree RSS **633.6→864→674.4 MiB**.
- **Device Toolkit follow-up:** a mobile-first local backup inspector now verifies a user-selected `NOOIRBK1` container, shows progress, supports cancellation and clearly labels data integrity as unauthenticated/non-restorable. It sends no request and does not expose device reads or restore. Focused backup tests passed **12/12**, the synthetic mobile Chromium flow passed **1/1**, the production build passed, and the PWA shell/update/offline test passed **1/1** after integration. Screenshot: `docs/screenshots/device-toolkit-backup-inspector-mobile.png`.
- **Status boundary:** synthetic Hub archive writer parity is validated for these fixtures. ZIP metadata/timestamps are not claimed byte-identical. Smart compression remains disabled; broad manga/profile, WebKit codec and reader validation are incomplete. No physical iPhone, e-reader or firmware operation was used.
- **Unpublished changes:** `b03529d` records the local inspector UI checkpoint; the exact PNG encoder port, smart-compression golden assertions, updated archive-size golden and report updates remain uncommitted. Local checkpoints are not pushed. Test results and compressed-member hash goldens are recorded in `docs/TESTING.md`; console logs/traces were not separately archived.

## Blockers and dependencies

- WebKit's prior inner-recovery export differed by **86,990/384,000** quantized pixels. The new raw Android frame/smoothing diagnostic has not reached CI. Local WebKit browser downloads returned HTTP 403.
- The WebKit runtime is absent in this workspace; Playwright cannot find its browser cache. iOS Safari/WebKit remains an external CI/physical-device acceptance item.
- GitHub write access is unavailable: injected `GH_TOKEN` is invalid and `git push` cannot prompt. The environment draft requests a scoped `NOOIR_WEBSITE_WRITE_TOKEN` and requires owner review/publication plus secure value entry. No credential value was read or saved in source.
- Cloud Environment exposes no private HTTP preview portal; physical iPhone testing is unavailable.
- Master/C3 review remains pending for secure device transport/identity, resource trust and package compatibility, and device-specific firmware installation/recovery. These do not block local conversion work.
- Live device operations, production resources, firmware flashing/recovery and public deployment remain gated.

## Next actions

1. Continue broader Hub codec/profile fixtures and smart-compression worker integration; keep smart compression disabled until whole-book and device-reader gates pass.
2. Validate mobile interruption/background behavior and PWA lifecycle; distinguish Chromium/WebKit emulation from physical iPhone and Android acceptance.
3. Continue companion reliability and capability work that does not need live device APIs; keep simulated and real-device data separate.
4. Integrate backup capture only after Master accepts identity and safe read/reset requirements; no firmware writes or recovery without device-specific review and physical validation.

**Approval decisions:** review/publish the existing environment authentication draft only if remote publication is required. No approval is needed for continued local synthetic development.
