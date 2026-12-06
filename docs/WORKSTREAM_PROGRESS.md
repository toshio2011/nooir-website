# Nooir Website workstream progress

- **Updated:** 2026-12-06 00:18 UTC
- **Branch:** `codex/nooir-tools-parity`
- **Phase:** Hub compression worker parity remains experimental

## Current checkpoint

- **Task:** Continue Nooir Hub converter parity and the approved mobile/PWA/device-companion roadmap while preserving production and device safety gates.
- **Completed locally:** The internal worker path now runs Hub compression selection for CBZ, EPUB 2 and EPUB 3. Synthetic Android X3/X4 raster goldens cover all four modes across all three formats (24 cases). The product UI remains on `ORIGINAL`; no smart-compression control is exposed.
- **Validation:** Focused Chromium worker E2E **1/1** across the 24 cases; strict Android/Robolectric parity **13/13** without golden updates; Vitest **135/135 across 22 files**; production build passed. Listed outputs preserve Android page pixels and non-image metadata; optimized modes reduce browser PNG size on these fixtures. Browser and Android PNG bytes and whole-archive bytes remain different.
- **Unpublished changes:** Worker, test, golden and doc changes are local and uncommitted on top of local checkpoint `acf172a`; remote publication is blocked by unavailable valid GitHub write credentials.
- **Evidence:** Synthetic fixtures and results are documented in [TESTING.md](TESTING.md). This checkpoint is non-visual; no new screenshot was needed.

## Next implementation steps

1. Measure the Android/Chromium image-byte and size differences across more source types, alpha handling and WebKit's image codecs; keep smart compression disabled in the product until the output and reader gates pass.
2. Continue Android inner-panel recovery/settings parity and mobile interruption/PWA validation without repeating already-passing cases.
3. Continue companion reliability with local synthetic data; keep connected-device data separate and live operations disabled.
4. Keep resource publication, firmware writes, backup restore/recovery and public deployment gated by their accepted contracts and device-specific validation.

## Blockers and dependencies

- The existing WebKit inner-recovery export discrepancy is **86,990/384,000** quantized pixels; a diagnostic awaits an authenticated CI rerun. Local WebKit download returned HTTP 403. Physical iPhone validation is unavailable.
- The injected GitHub token is invalid and `NOOIR_WEBSITE_WRITE_TOKEN` is absent; commits cannot be pushed from this environment.
- The Cloud environment exposes SSH only and no HTTP preview port. A private phone preview still needs port **5173**.
- Master/C3 review of secure device transport and identity, resource trust/compatibility, and device-specific firmware install/recovery plans remains pending. Independent converter work continues.
- No physical device, firmware write, recovery, production resource delivery or public deployment occurred.

**Approval decisions:** none for ongoing local synthetic work. Owner action is required to configure reviewed GitHub write access and a private HTTP preview if remote publication or phone preview is needed.
