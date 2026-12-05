# Nooir Website workstream progress

**Updated:** 2026-12-05 13:02 UTC
**Branch:** `codex/nooir-tools-parity`
**Phase:** converter parity experiments; Device Toolkit remains read-only

## Current work

- Added an isolated TypeScript port of Mihon-Nooir's experimental smart-compression quality and selection policy at pinned commit `b5edb30235bdf7bb431b03434e708ee856158dbb`. Kotlin-generated synthetic goldens cover five Android ARGB metrics and eleven mode/threshold/fallback decisions. The selector has no worker/UI connection; image codecs and PNG optimization are not ported.
- Fflate level-6 measurement matches its level-6 EPUB ZIP writer. It measures 4 bytes for a repetitive fixture where Hub Java `Deflater` measures 5. CBZ uses level 1 and compression-only level 9, so target writer measurements still need adapters. Smart compression remains unverified and disabled.
- Published ZIP preflight (`e414d8b`) and the expiring encrypted backup journal (`9f43148`) remain in the assigned branch. The journal is not connected to live device reads or backup export.

## Validation

- Full Vitest: **110/110 across 18 files**; production build passed.
- `npm run test:hub-compression-parity`: **4/4** focused tests, regenerating the golden from clean pinned Hub source with Kotlin 2.2.20.
- Published archive flow evidence remains **5/5** targeted Chromium tests; the backup IndexedDB flow remains **1/1** synthetic Chromium test. No browser-visible UI changed in this selector-only experiment.
- No simulator, physical reader, phone or firmware write/backup/recovery was used. Test logs/traces are summarized, not separately archived.

## Unpublished changes and blockers

- Smart-compression policy port, Kotlin golden generator/fixture, tests, MIT attribution and docs are published at `3280a1a2af0cdd1de9715c6af70810248fb77c6d`. No unpublished changes remain.
- Complete compression parity still needs Android-compatible PNG/JPEG codec behavior, PNG optimizer parity, actual output-book size comparisons and candidate decisions across shared synthetic manga pages. The current primitive alone does not enable this feature.
- Device reads still need Master/C3's accepted unique device identity and exact model/revision read/reset contract. Flashing, restore and stock recovery remain locked. The coordination request is [Website issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7438082342).
- Secure companion transport/pairing and C3 resource trust/package acceptance remain pending. The private phone preview and physical iPhone/simulator validation are unavailable because Cloud Environment exposes SSH only, not an HTTP portal or hardware simulator.

## Next steps

1. Continue browser/Android codec parity and full-book compression checks while keeping unverified compression disabled.
2. Continue large-archive resource testing and independent EPUB/CBZ writer parity.
3. Resume backup integration only after an owner-approved unique device identity and read/reset contract.

No approval is needed for local synthetic parity work. Device identity, transport trust and firmware operations remain owner-reviewed gates.
