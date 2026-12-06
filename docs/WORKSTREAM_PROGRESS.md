# Nooir Website workstream progress

- **Updated:** 2026-12-06 02:14 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Extending pinned Hub settings coverage across device profiles

## Current checkpoint

- **Task:** Continue Nooir Hub converter parity and the approved mobile/PWA/device-companion roadmap while preserving production and device safety gates.
- **Completed/published:** Compression-worker matrix and byte report are pushed through `1cfefe5`; alpha compositing/lazy-load and alpha quality-gate coverage are pushed through `3a60513`. One-page Android X3/X4 fixtures cover four modes × three formats (24 cases); two-page exports cover both profiles, all formats and ORIGINAL/HIGH (12 cases).
- **New checkpoint:** Published as [`f518ecd`](https://github.com/toshio2011/nooir-website/commit/f518ecd). Synthetic line-art has pinned Android `AndroidPageSource` X3/X4 page-level goldens. Both profiles pass ORIGINAL/HIGH/BALANCED/SMALL CBZ checks and HIGH EPUB2/3 checks (12 cases); ORIGINAL is pixel-exact. Strict Android/Robolectric parity passed **15/15** and the full compression E2E passed **8/8**. No production code changed.
- **Ongoing settings matrix:** Published at [`f437056`](https://github.com/toshio2011/nooir-website/commit/f437056). The same line-art input has pinned Android levels for the four explicit render algorithms. Focused Chromium passed **32/32** X3/X4 × renderer × compression combinations; strict Android parity passed **16/16** and the full compression E2E passed **9/9**. This changes tests/fixtures only and remains internal.
- **New source-class check:** Published at [`55b88f5`](https://github.com/toshio2011/nooir-website/commit/55b88f5). A synthetic textured source using existing Android X3/X4 page goldens passes all four modes in CBZ and HIGH in EPUB 2/3 (**12 cases**). ORIGINAL is pixel-exact; all candidates meet Hub quality gates. The full compression E2E passed **10/10**. No production code changed.
- **Prior implementation validation:** Alpha-derived pages passed Hub PSNR, dark-recall and tile-MSE gates; default alpha CBZ/EPUB 2/3 output matched Android pixels without loading compression modules. Vitest **135/135 across 22 files** and production build passed on the worker implementation checkpoint.
- **Measured difference:** In Chromium 156.0.8078.79, original browser PNGs were **90,571–90,765 bytes larger** than Android. HIGH/BALANCED/SMALL reduced the gap to **1,611 bytes (X3)** and **2,028 bytes (X4)**; CBZ/EPUB 2 archive deltas were **1,591/2,024 bytes**. EPUB 3 total size is excluded because its random UUID changes DEFLATE length. Smart compression remains experimental and has no UI control.
- **New device-profile matrix:** Published at [`d981077`](https://github.com/toshio2011/nooir-website/commit/d981077). It uses the actual Hub X4 Pro, X4 Classic and Picco profile definitions and format allowlists. Android/Robolectric strict parity passed **17/17**; Chromium checked **28** model/format/compression combinations and the full compression E2E passed **11/11**. X4 Classic and Picco results are generic EPUB conversion checks, not stock-reader acceptance.
- **Profile source consolidation:** Removed the worker's duplicate dimensions; worker rendering and all displayed dimension labels now use `deviceCatalog.ts`, pinned to Hub geometry and allowlists. The validated 28-case Android-backed matrix is unchanged. Local validation: Vitest **135/135**, build passed, profile conversion **1/1**, profile/settings workflow **1/1**.
- **WebKit diagnostics:** CI reporter now emits GitHub test annotations and list output; CI captures failure-only screenshots, traces and video in addition to the HTML report artifact. Config loading succeeded and lists **7** WebKit tests. No layout changes were made without a failing assertion.
- **Published landscape parity:** [`f6154bd`](https://github.com/toshio2011/nooir-website/commit/f6154bd) pins a synthetic line-art Android `AndroidPageSource` landscape golden at 480×800. Strict Android/Robolectric parity passed **18/18**; the full Chromium smart-compression E2E passed **12/12**, including X4 Pro CBZ, X4 Classic EPUB3 and Picco EPUB3 with Hub `LANDSCAPE` in ORIGINAL/HIGH (**6 profile/mode cases**). ORIGINAL page levels are exact; optimized output passes Hub quality gates. Tests and fixture only; no production behavior changed.
- **Compression-only CBZ validation:** Published at [`1aae09d`](https://github.com/toshio2011/nooir-website/commit/1aae09d); a browser E2E repacks a synthetic CBZ and checks page-image, ComicInfo and Nooir metadata members remain byte-identical. The focused Chromium test passed **1/1**; archive compression and ZIP-bounds unit tests passed **10/10**. Input remains synthetic and local.
- **WebKit serial experiment:** Run [47596640744](https://github.com/toshio2011/nooir-website/actions/runs/47596640744) passed **6/7** tests when serialized; EPUB passed, CBZ still loses its page context. This suggests process contention contributed to the EPUB failure but does not explain CBZ. The next run adds sanitized page/worker error diagnostics and a 45-second budget only to CBZ.
- **Landscape UI parity:** Locally, the mobile settings workflow now persists orientation and sends it through the worker. A downloaded X4 XTCH export matched the pinned Android landscape levels exactly (**1/1**); the build passed. Landscape is disabled on X3 without an Android landscape golden. Screenshot: [mobile landscape settings](screenshots/nooir-tools-mobile-landscape-settings.png).
- **Unpublished changes:** Landscape settings integration, its Android-backed mobile export test/screenshot, CBZ lifecycle diagnostics, and updated roadmap/testing documentation are local. Latest published checkpoint is `6060ad2`.

## Next implementation steps

1. Extend exact Android-backed device/profile/settings cases where synthetic references already exist; retain stock-reader claims as unverified.
2. Continue compression-only large-file behavior and full output validation, then advance companion reliability with local synthetic fixtures.
3. Rerun serial WebKit with bounded CBZ lifecycle diagnostics; if the failure persists, leave it blocked on inaccessible traces rather than speculating about layout.
4. Advance read-only Device Toolkit foundations only where owner-approved identity/layout data is not required; keep live operations disabled.
5. Keep production resources, firmware writes, backup restore/recovery and public deployment behind existing acceptance gates.

## Blockers and dependencies

- GitHub Actions run [47596640744](https://github.com/toshio2011/nooir-website/actions/runs/47596640744) failed one worker conversion case after the mobile viewport check; **6/7** tests passed. CI serial execution fixed the EPUB context failure; CBZ still fails. GitHub annotates the test and archives artifacts, but signed log/artifact downloads return HTTP 403. The next CBZ-only instrumentation is prepared locally.
- Local WebKit is unavailable. Installation of Playwright WebKit 27.2 / revision 2388 failed: all mirrors returned HTTP 403 `Domain forbidden`. The restricted-network draft adding Playwright domains still requires publication. Check annotations for run 47591475682 only report exit code 1; GitHub's log endpoint also returned HTTP 403, so the failing assertion remains unknown. WebKit parity is not claimed.
- The Cloud environment exposes SSH only; no HTTP preview portal is configured, so a private phone preview is unavailable. Physical iPhone validation is also unavailable.
- Master/C3 review of secure device transport and identity, resource trust/compatibility, and device-specific firmware install/recovery plans remains pending.
- No physical device, firmware write, recovery, production resource delivery or public deployment occurred.

**Approval decisions:** none for local synthetic work. The owner must publish the saved environment draft for WebKit downloads and add an HTTP portal if a private phone preview is still required. Repository Git writes work through the environment proxy; no website token was needed for prior published checkpoints.
