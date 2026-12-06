# Nooir Website workstream progress

- **Updated:** 2026-12-06 00:34 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Measuring worker output parity across platform codecs

## Current checkpoint

- **Task:** Continue Nooir Hub converter parity and the approved mobile/PWA/device-companion roadmap while preserving production and device safety gates.
- **Completed locally:** The internal worker path runs Hub compression selection for CBZ, EPUB 2 and EPUB 3. Single-page Android X3/X4 fixtures cover all four modes across all formats (24 cases); two-page exports cover both profiles, all formats and ORIGINAL/HIGH modes (12 cases), with source order and page pixels checked against Android levels. A pinned Chromium size report now measures Android/Chromium byte deltas. The UI remains on `ORIGINAL`; no smart-compression control is exposed.
- **Validation:** Full `e2e/smart-compression.spec.ts` passed **5/5**; strict Android/Robolectric parity passed **14/14** without golden updates. The updated worker size-snapshot check passed **1/1** in update and strict modes. Vitest **135/135 across 22 files** and production build passed on the worker implementation checkpoint; this follow-up changes tests and synthetic fixtures only.
- **Unpublished changes:** The measurement/test follow-up is in progress on top of local commit `9243106`. Remote publication status is being rechecked through the configured Git transport.
- **Evidence:** Synthetic fixtures and results are documented in [TESTING.md](TESTING.md). This checkpoint is non-visual; no new screenshot was needed.

## Next implementation steps

1. Extend the pinned byte-delta measurements to additional source images and device profiles; compare WebKit codecs when the browser runtime is available. Keep the control disabled until output and reader gates pass.
2. Continue Android inner-panel recovery/settings parity and mobile interruption/PWA validation without repeating already-passing cases.
3. Continue companion reliability with local synthetic data; keep connected-device data separate and live operations disabled.
4. Keep resource publication, firmware writes, backup restore/recovery and public deployment gated by their accepted contracts and device-specific validation.

## Blockers and dependencies

- The existing WebKit inner-recovery export discrepancy is **86,990/384,000** quantized pixels; a diagnostic awaits an authenticated CI rerun. Local WebKit download returned HTTP 403. Physical iPhone validation is unavailable.
- Native GitHub read access works through the environment proxy. A read check does not prove push permission; the current local commits still need a non-mutating push-permission check before publication.
- The Cloud environment exposes SSH only and no HTTP preview port. A private phone preview still needs port **5173**.
- Master/C3 review of secure device transport and identity, resource trust/compatibility, and device-specific firmware install/recovery plans remains pending. Independent converter work continues.
- No physical device, firmware write, recovery, production resource delivery or public deployment occurred.

**Approval decisions:** none for ongoing local synthetic work. Owner action is required to configure reviewed GitHub write access and a private HTTP preview if remote publication or phone preview is needed.
