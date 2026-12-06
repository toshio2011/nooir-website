# Nooir Website workstream progress

- **Updated:** 2026-12-06 00:53 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Expanding experimental worker compression parity across source classes

## Current checkpoint

- **Task:** Continue Nooir Hub converter parity and the approved mobile/PWA/device-companion roadmap while preserving production and device safety gates.
- **Completed/published:** Compression-worker matrix and byte report are pushed through `1cfefe5`; alpha compositing/lazy-load and alpha quality-gate coverage are pushed through `3a60513`. One-page Android X3/X4 fixtures cover four modes × three formats (24 cases); two-page exports cover both profiles, all formats and ORIGINAL/HIGH (12 cases).
- **New checkpoint:** Synthetic line-art now has pinned Android `AndroidPageSource` X3/X4 page-level goldens. Both profiles pass ORIGINAL/HIGH/BALANCED/SMALL CBZ checks and HIGH EPUB2/3 checks (12 cases); ORIGINAL is pixel-exact. Strict Android/Robolectric parity passed **15/15** and the full compression E2E passed **8/8**. The test-only changes and evidence in `docs/TESTING.md` are ready for checkpoint publication; no production code changed.
- **Prior implementation validation:** Alpha-derived pages passed Hub PSNR, dark-recall and tile-MSE gates; default alpha CBZ/EPUB 2/3 output matched Android pixels without loading compression modules. Vitest **135/135 across 22 files** and production build passed on the worker implementation checkpoint.
- **Measured difference:** In Chromium 156.0.8078.79, original browser PNGs were **90,571–90,765 bytes larger** than Android. HIGH/BALANCED/SMALL reduced the gap to **1,611 bytes (X3)** and **2,028 bytes (X4)**; CBZ/EPUB 2 archive deltas were **1,591/2,024 bytes**. EPUB 3 total size is excluded because its random UUID changes DEFLATE length. Smart compression remains experimental and has no UI control.
- **Unpublished changes:** Android line-art page goldens, Kotlin golden test, Chromium mode/quality E2E and this report update are local and uncommitted. Latest published commit is `3a60513`.

## Next implementation steps

1. Publish this validated line-art fixture checkpoint, then extend Android-versus-worker validation to another synthetic raster class and more settings combinations.
2. Compare WebKit codec behavior when browser download access is restored; continue Android recovery/settings parity work.
3. Continue companion reliability with local synthetic data; keep connected-device data separate and live operations disabled.
4. Keep production resources, firmware writes, backup restore/recovery and public deployment behind their existing acceptance gates.

## Blockers and dependencies

- GitHub Actions run [47589204757](https://github.com/toshio2011/nooir-website/actions/runs/47589204757) installed WebKit but failed `Run mobile WebKit checks`; later row, PWA and compression steps were skipped. Public annotations show only exit code 1; log/artifact downloads return HTTP 403, so the failing browser assertion remains unknown. The separate WebKit compression step has not run.
- Local WebKit is unavailable. Playwright's dry run identified `cdn.playwright.dev` and `playwright.download.prss.microsoft.com`; a restricted-network draft adding these domains was saved and requires publication. WebKit parity is not claimed.
- The Cloud environment exposes SSH only; no HTTP preview portal is configured, so a private phone preview is unavailable. Physical iPhone validation is also unavailable.
- Master/C3 review of secure device transport and identity, resource trust/compatibility, and device-specific firmware install/recovery plans remains pending.
- No physical device, firmware write, recovery, production resource delivery or public deployment occurred.

**Approval decisions:** none for local synthetic work. The owner must publish the saved environment draft for WebKit downloads and add an HTTP portal if a private phone preview is still required. Repository Git writes work through the environment proxy; no website token was needed for prior published checkpoints.
