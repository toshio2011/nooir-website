# Nooir Website workstream progress

**Updated:** 2026-12-05 12:49 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** Device Toolkit read-only foundation; converter parity continuation

## Current checkpoint

- Hardened ZIP/CBZ/EPUB preflight before `fflate` expansion. It validates EOCD/comment bounds, central/local headers, unique bounded names, data descriptors, local ranges and archive size declarations. Self-extracting prefixes and standard streaming descriptors pass; ZIP64, split-disk and encrypted members fail closed. No Hub conversion algorithms changed.
- The encrypted, expiring IndexedDB backup journal from the previous checkpoint remains an isolated foundation. It is not connected to live reads or backup export; current diagnostics do not provide its required approved per-device identity token.
- The work follows Master’s 1.6.8 boundaries: X3/original X4, separate X4 Pro/Classic, and Picco-specific partition plans. The Website has not enabled live device operations, firmware writes, restore, production resources or public deployment.

## Validation

- Full Vitest: **106/106 across 17 files**. Production build passed.
- Targeted Chromium: **5/5** for malformed local-header refusal and valid CBZ, image EPUB, ZIP compression and text-EPUB compression. The backup journal also passed **1/1** synthetic IndexedDB flow for encrypted chunks, reload resume, wrong token/tab rejection and expiry cleanup.
- Earlier published evidence remains in [TESTING.md](TESTING.md), including Hub/Android raster and panel goldens. No screenshot was needed for these parser/storage changes.
- Implementation and validation remain separate from simulator/device acceptance. No physical backup, flash or recovery was done.

## Unpublished changes and blockers

- No unpublished source changes remain. Latest published source checkpoint: `e414d8b3073a8726b69a772527f7dc863df9e861`; this progress report is synchronized on the assigned branch.
- Remaining converter work: large-archive resource behavior, Hub EPUB/CBZ writer parity, smart compression, PDF/EPUB parity, and remaining Hub settings. The Java2D sampling question still needs Hub-owner disposition.
- Device reads require Master/C3’s approved stable per-device identity signal and exact model/revision read and port-open/reset contract. This request and synthetic evidence were sent to [issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7438082342). Flashing, restore and stock recovery remain locked pending physical acceptance.
- Secure companion transport/pairing and C3 resource trust/package acceptance remain dependencies; independent converter work continues.
- Cloud Environment exposes SSH only, with no HTTP preview portal. Physical iPhone/simulator validation is unavailable here. Test logs/traces are summarized but not separately archived.

## Next steps

1. Publish this parser checkpoint, then compare Hub smart-compression selection and EPUB/CBZ writer outputs using synthetic fixtures.
2. Connect temporary backup chunks only after approved device identity and read/reset contracts exist.
3. Continue mobile/PWA and companion reliability without enabling live LAN operations.

No owner decision is needed for local archive validation. Device identity/read plans, transport trust and production release gates remain owner-reviewed.
