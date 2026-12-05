# Nooir Website workstream progress

**Updated:** 2026-12-05 22:54 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** Hub archive writer parity improved; local backup inspection UI and mobile/PWA validation continue

## Latest checkpoint

- **Current task:** continue converter parity, mobile/PWA reliability and companion work without waiting on firmware-side contracts.
- **New implementation:** replaced the CBZ/EPUB/compression-only DEFLATE path with pinned Pako 2.2.0 and ZIP32 framing that emits Hub-compatible data descriptors. EPUB `mimetype` remains first and stored. Kotlin goldens now pin each raw compressed member hash. Pako attribution and MIT/Zlib notices are recorded.
- **Validation:** `npm test` **135/135 across 22 files**; Hub CBZ and EPUB golden runners pass; synthetic output matches **4/4 CBZ** and **45/45 EPUB** raw compressed members and all five EPUB plus CBZ archive sizes. Targeted Chromium archive/export and compression checks passed after one isolated retry of an initial navigation error. The production build and offline PWA shell test passed **1/1**. Mobile-discard memory run: 100 synthetic PDF pages in **11.2 s**, document heap **19.8→54.5→19.0 MiB**, process-tree RSS **633.6→864→674.4 MiB**.
- **Device Toolkit follow-up:** a mobile-first local backup inspector now verifies a user-selected `NOOIRBK1` container, shows progress, supports cancellation and clearly labels data integrity as unauthenticated/non-restorable. It sends no request and does not expose device reads or restore. Focused backup tests passed **12/12**, the synthetic mobile Chromium flow passed **1/1**, the production build passed, and the PWA shell/update/offline test passed **1/1** after integration. Screenshot: `docs/screenshots/device-toolkit-backup-inspector-mobile.png`.
- **Status boundary:** synthetic Hub archive writer parity is validated for these fixtures. ZIP metadata/timestamps are not claimed byte-identical. Smart compression remains disabled; broad manga/profile, WebKit codec and reader validation are incomplete. No physical iPhone, e-reader or firmware operation was used.
- **Unpublished changes:** the UI, screenshot and documentation changes are local and not yet committed or pushed. Prior local checkpoints are also unpublished remotely. Test results and compressed-member hash goldens are recorded in `docs/TESTING.md`; console logs/traces were not separately archived.

## Blockers and dependencies

- WebKit's prior inner-recovery export differed by **86,990/384,000** quantized pixels. The new raw Android frame/smoothing diagnostic has not reached CI. Local WebKit browser downloads returned HTTP 403.
- GitHub write access is unavailable: injected `GH_TOKEN` is invalid and `git push` cannot prompt. The environment draft requests a scoped `NOOIR_WEBSITE_WRITE_TOKEN` and requires owner review/publication plus secure value entry. No credential value was read or saved in source.
- Cloud Environment exposes no private HTTP preview portal; physical iPhone testing is unavailable.
- Master/C3 review remains pending for secure device transport/identity, resource trust and package compatibility, and device-specific firmware installation/recovery. These do not block local conversion work.
- Live device operations, production resources, firmware flashing/recovery and public deployment remain gated.

## Next actions

1. Continue Hub writer/codec parity with synthetic fixtures and keep smart compression disabled until whole-book and device-reader gates pass.
2. Validate mobile interruption/background behavior and PWA lifecycle; distinguish Chromium/WebKit emulation from physical iPhone and Android acceptance.
3. Continue companion reliability and capability work that does not need live device APIs; keep simulated and real-device data separate.
4. Integrate backup capture only after Master accepts identity and safe read/reset requirements; no firmware writes or recovery without device-specific review and physical validation.

**Approval decisions:** review/publish the existing environment authentication draft only if remote publication is required. No approval is needed for continued local synthetic development.
