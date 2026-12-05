# Nooir Website workstream progress

**Updated:** 2026-12-05 23:22 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** Hub archive writer parity improved; local backup inspection UI and mobile/PWA validation continue

## Latest checkpoint

- **Current task:** continue converter parity, mobile/PWA reliability and companion work without waiting on firmware-side contracts.
- **New implementation:** replaced the CBZ/EPUB/compression-only DEFLATE path with pinned Pako 2.2.0 and ZIP32 framing that emits Hub-compatible data descriptors. The PNG scanline repacker now also uses Pako's level-9 zlib output, matching the pinned Android `DeflaterOutputStream`. EPUB `mimetype` remains first and stored. Kotlin goldens pin compressed member hashes; Pako attribution and MIT/Zlib notices are recorded.
- **Validation:** `npm test` **135/135 across 22 files** before the UI-only changes; Hub CBZ/EPUB goldens pass. The expanded Android API 35 compression harness reproducibly passed **11 tests** with X4 **480×800** and X3 **528×792** synthetic pages. Chromium matched all **5/5** Android lossless PNG files, **15/15** JPEG files, candidate/mode decisions and **60/60** single-page CBZ/EPUB archive lengths; strict smart-compression E2E passed **2/2**. The earlier full Chromium run had 47 passes and one stale size-golden failure; after refreshing goldens and adding the two profile fixtures, the focused suite passes, but the full suite has not been rerun. The production build, mobile backup inspector verification/cancellation checks, and desktop/mobile PWA shell checks passed **1/1 each**. Mobile-discard memory run: 100 synthetic PDF pages in **11.2 s**, document heap **19.8→54.5→19.0 MiB**, process-tree RSS **633.6→864→674.4 MiB**.
- **Device Toolkit follow-up:** a mobile-first local backup inspector verifies user-selected `NOOIRBK1` containers, reports progress, cancels cleanly and labels integrity as unauthenticated/non-restorable. Synthetic Chromium checks cover successful local inspection, cancellation of an 8 MiB / 32-chunk verification with no partial result, and a malformed container with a clear error; all passed **1/1** each with no POST requests. Focused backup tests passed **12/12**; desktop and mobile PWA shell tests passed **1/1** each. Screenshot: `docs/screenshots/device-toolkit-backup-inspector-mobile.png`.
- **Status boundary:** synthetic Hub archive writer parity is validated for these fixtures. ZIP metadata/timestamps are not claimed byte-identical. Smart compression remains disabled; broad manga/profile, WebKit codec and reader validation are incomplete. No physical iPhone, e-reader or firmware operation was used.
- **Unpublished changes:** prior local commits through `b7e498a` remain unpushed. The X4 and X3 candidate fixtures, Android harness cases, 60-case Chromium archive golden, documentation and associated E2E fixture registration are uncommitted. Test outcomes are in `docs/TESTING.md`; console logs/traces were not separately archived.

## Blockers and dependencies

- WebKit's prior inner-recovery export differed by **86,990/384,000** quantized pixels. The new raw Android frame/smoothing diagnostic has not reached CI. Local WebKit browser downloads returned HTTP 403.
- The WebKit runtime is absent in this workspace; Playwright cannot find its browser cache. iOS Safari/WebKit remains an external CI/physical-device acceptance item.
- GitHub write access is unavailable: injected `GH_TOKEN` is invalid and `git push` cannot prompt. The environment draft requests a scoped `NOOIR_WEBSITE_WRITE_TOKEN` and requires owner review/publication plus secure value entry. No credential value was read or saved in source.
- Cloud Environment exposes SSH only (port 22) and has no HTTP preview port, so a phone-accessible private preview cannot be opened until the owner adds an HTTP preview for app port 5173, as specified in the environment start instructions. Physical iPhone testing is also unavailable.
- Master/C3 review remains pending for secure device transport/identity, resource trust and package compatibility, and device-specific firmware installation/recovery. These do not block local conversion work.
- Live device operations, production resources, firmware flashing/recovery and public deployment remain gated.

## Next actions

1. Extend compression parity to more X3/X4 source content and multi-page archive inputs before considering worker integration; keep smart compression disabled until broader gates pass.
2. Validate mobile interruption/background behavior and PWA lifecycle; distinguish Chromium/WebKit emulation from physical iPhone and Android acceptance.
3. Continue companion reliability and capability work that does not need live device APIs; keep simulated and real-device data separate.
4. Integrate backup capture only after Master accepts identity and safe read/reset requirements; no firmware writes or recovery without device-specific review and physical validation.
5. Once the owner adds HTTP preview port 5173, run Vite on that port and provide the requested private phone preview.

**Approval decisions:** owner action is needed to add HTTP preview port 5173 for phone access. Review/publish the existing authentication draft only if remote source publication is required. No approval is needed for continued local synthetic development.
