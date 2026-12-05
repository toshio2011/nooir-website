# Nooir Website workstream progress

- **Updated:** 2026-12-05 23:37 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Converter parity; compression remains experimental and disabled

## Current checkpoint

- **Task:** Extend Hub smart-compression and archive parity while continuing the existing mobile/PWA and companion roadmap.
- **New evidence:** Android API 35/Robolectric goldens now cover two-page, two-chapter CBZ, EPUB 2 and EPUB 3 archives for X3 (528×792) and X4 (480×800). The same generated page is repeated in each chapter; this validates multi-page writer ordering and metadata, not varied-source image selection. Chromium matched Android archive member order, sizes and hashes for all **24/24** mode/format/profile cases. The X4 worker CBZ image also matches the Android quantized page golden at **0/384,000** pixels; the invalid raw-color comparison was replaced.
- **Validation:** Strict `npm run test:android-parity` passed **11 tests** without updating goldens. The full focused Chromium smart-compression E2E passed **3/3**. Earlier published/local evidence remains in [TESTING.md](TESTING.md). No app runtime or physical device was used for this checkpoint.
- **Implementation boundary:** Smart compression is still disabled in the product. Varied-page multi-page selection, conversion-worker/UI integration, broader source/profile coverage, WebKit encoder parity and reader acceptance remain incomplete.
- **Unpublished changes:** The two new Android multi-page golden files, harness/E2E updates, and parity-document edits are local and not yet committed or pushed.

## Ongoing roadmap

1. Add varied synthetic page content to multi-page compression goldens and test page-by-page candidate selection before any worker/UI integration.
2. Continue mobile interruption/background recovery, accessible navigation and PWA install/update/offline validation. Record WebKit emulation and physical-phone acceptance separately.
3. Continue companion reliability using local synthetic data; keep simulated and live device data clearly separated.
4. Keep backup capture, restore, recovery, live device operations, resource distribution and firmware flashing behind their accepted contracts and device-specific validation gates.

## Blockers and dependencies

- Prior WebKit inner-recovery export differed from Android by **86,990/384,000** quantized pixels. The diagnostic awaits an authenticated CI rerun; the local WebKit browser is unavailable (download returned HTTP 403). Physical iPhone validation is unavailable.
- GitHub write access is unavailable: injected `GH_TOKEN` is invalid and the scoped `NOOIR_WEBSITE_WRITE_TOKEN` is not configured. Local checkpoints cannot be pushed.
- The Cloud environment exposes SSH only and has no HTTP preview port. The owner must add the documented port **5173** before a private phone-accessible preview is possible.
- Master/C3 review of secure transport and identity, resource trust/compatibility, and device-specific firmware installation/recovery remains pending. Independent local converter work continues.
- No physical device, firmware write, recovery operation, production resource delivery or public deployment was performed.

**Approval decisions:** owner action is needed to add the private HTTP preview port and configure reviewed repository write access if remote publication is required. No approval is needed for continued local synthetic development.
