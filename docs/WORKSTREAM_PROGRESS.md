# Nooir Website workstream progress

- **Updated:** 2026-12-06 00:42 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Measuring experimental worker compression parity across platform codecs

## Current checkpoint

- **Task:** Continue Nooir Hub converter parity and the approved mobile/PWA/device-companion roadmap while preserving production and device safety gates.
- **Completed/published:** Compression-worker matrix and byte report are pushed through `1cfefe5`; the current branch also includes report commit `656ab20`. One-page Android X3/X4 fixtures cover four modes × three formats (24 cases); two-page exports cover both profiles, all formats and ORIGINAL/HIGH (12 cases). The transparent Android X4 page now also checks CBZ/EPUB 2/3 output and confirms the default ORIGINAL worker requests neither lazy compression module.
- **Validation:** Full `e2e/smart-compression.spec.ts` passed **5/5** at the compression checkpoint; strict Android/Robolectric parity **14/14**; the focused byte-snapshot E2E passed **1/1** in update and strict modes. New alpha/lazy-load E2E passed **1/1**. Vitest **135/135 across 22 files** and production build passed on the worker implementation checkpoint. No production code changed in this follow-up.
- **Measured difference:** In Chromium 156.0.8078.79, original browser PNGs were **90,571–90,765 bytes larger** than Android. HIGH/BALANCED/SMALL reduced the gap to **1,611 bytes (X3)** and **2,028 bytes (X4)**; CBZ/EPUB 2 archive deltas were **1,591/2,024 bytes**. EPUB 3 total size is excluded because its random UUID changes DEFLATE length. Smart compression remains experimental and has no UI control.
- **Unpublished changes:** The alpha compositing/lazy-load test and its documentation are local and uncommitted; the latest published branch is `656ab20`.

## Next implementation steps

1. Exercise the worker compression path on more Android raster inputs, including alpha and line-art cases, and broaden profile coverage.
2. Compare WebKit codec behavior after the browser download environment change is published; continue the existing Android recovery/settings parity work.
3. Continue companion reliability with local synthetic data; keep connected-device data separate and live operations disabled.
4. Keep production resources, firmware writes, backup restore/recovery and public deployment behind their existing acceptance gates.

## Blockers and dependencies

- Local WebKit is unavailable. Playwright's dry run identified `cdn.playwright.dev` and `playwright.download.prss.microsoft.com`; a restricted-network draft adding these domains was saved and requires publication. WebKit parity is not claimed.
- The Cloud environment exposes SSH only; no HTTP preview portal is configured, so a private phone preview is unavailable. Physical iPhone validation is also unavailable.
- Master/C3 review of secure device transport and identity, resource trust/compatibility, and device-specific firmware install/recovery plans remains pending.
- No physical device, firmware write, recovery, production resource delivery or public deployment occurred.

**Approval decisions:** none for local synthetic work. The owner must publish the saved environment draft for WebKit downloads and add an HTTP portal if a private phone preview is still required. Repository Git writes work through the environment proxy; no website token was needed for the published checkpoints.
