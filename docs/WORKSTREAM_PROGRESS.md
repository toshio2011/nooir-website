# Nooir Website workstream progress

- **Updated:** 2026-12-06 00:40 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Measuring experimental worker compression parity across platform codecs

## Current checkpoint

- **Task:** Continue Nooir Hub converter parity and the approved mobile/PWA/device-companion roadmap while preserving production and device safety gates.
- **Completed/published:** Commit `1cfefe5` is pushed. The internal worker uses Hub compression selection for CBZ, EPUB 2 and EPUB 3. One-page Android X3/X4 fixtures cover four modes and three formats (24 cases); two-page exports cover both profiles, all formats and ORIGINAL/HIGH (12 cases), with page order and decoded levels checked against Android.
- **Validation:** Full `e2e/smart-compression.spec.ts` passed **5/5**; strict Android/Robolectric parity **14/14**; focused Chromium byte-snapshot check **1/1** in update and strict modes. Vitest **135/135 across 22 files** and production build passed on the worker implementation checkpoint. No production code changed in the fixture/measurement follow-ups.
- **Measured difference:** In Chromium 156.0.8078.79, original browser PNGs were **90,571–90,765 bytes larger** than Android. HIGH/BALANCED/SMALL reduced the gap to **1,611 bytes (X3)** and **2,028 bytes (X4)**; CBZ/EPUB 2 archive deltas were **1,591/2,024 bytes**. EPUB 3 total size is excluded because its random UUID changes DEFLATE length. Smart compression remains experimental and has no UI control.
- **Unpublished changes:** None. Commit `1cfefe5` and this report are pushed to the assigned branch.

## Next implementation steps

1. Exercise the worker compression path on more Android raster inputs, including alpha and line-art cases, and broaden profile coverage.
2. Compare WebKit codec behavior after the browser download environment change is published; continue the existing Android recovery/settings parity work.
3. Continue companion reliability with local synthetic data; keep connected-device data separate and live operations disabled.
4. Keep production resources, firmware writes, backup restore/recovery and public deployment behind their existing acceptance gates.

## Blockers and dependencies

- Local WebKit is unavailable. Playwright's dry run identified `cdn.playwright.dev` and `playwright.download.prss.microsoft.com`; a restricted-network environment draft adding these domains was saved and requires publication. WebKit parity is not claimed.
- The Cloud environment exposes SSH only; no HTTP preview portal is configured, so a private phone preview is unavailable. Physical iPhone validation is also unavailable.
- Master/C3 review of secure device transport and identity, resource trust/compatibility, and device-specific firmware install/recovery plans remains pending.
- No physical device, firmware write, recovery, production resource delivery or public deployment occurred.

**Approval decisions:** none for local synthetic work. The owner must publish the saved environment draft for WebKit downloads and add an HTTP portal if a private phone preview is still required.
