# Nooir Website workstream progress

**Updated:** 2026-12-05 12:46 UTC

**Branch:** `codex/nooir-tools-parity`

**Phase:** read-only Device Toolkit foundation and independent converter/companion continuation

## New implementation

- Reviewed Master `PROJECT_CONTEXT.md` (head `40c627b9`), shared 1.6.8 queue (head `aeff7115`) and the five-device capability matrix. Master’s reply in [website issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7437240317) asks the Website to keep tooling read-only and publish exact browser evidence. It does not approve a device API, backup read, flash plan or recovery action. The Website follows C3 runtime X3/X4, separate Pro/Classic S3 profiles and Picco’s distinct single-slot profile.
- Read-only USB diagnostics now detect flash size from the probed ID before reading the table; unknown sizes stop without a default. The result records the table SHA-256. Synthetic fixtures exercise X3, original X4, X4 Pro and Picco; X4 Classic and unknown/mismatched profiles remain unsupported.
- Added the local `NOOIRBK1` integrity-container foundation. It records device provenance without guessing, separates firmware, partition, personal data, settings and SD scopes, hashes the manifest and 256 KiB payload chunks, and caps payload at 256 MiB. Partition capture checks an exact supported table/profile/range. Containers explicitly have no authenticity and are non-restorable. The mock read-only range adapter is not connected to the UI or any live device.
- Added an isolated IndexedDB resume vault for explicit-opt-in firmware capture prototypes: AES-GCM chunks with a stored non-extractable key, 32 MiB cap, tab/profile/range binding and a 30-minute default expiry. It can resume after reload and purges expired records on access. The vault requires a per-device identity token that current diagnostics do not supply, and is not connected to device reads or container export.
- Hardened ZIP/CBZ/EPUB preflight before `fflate` expansion: validates the EOCD/comment boundary, central directory structure, unique bounded names, local-header agreement, member data and descriptors, and overlapping ranges. It accepts self-extracting prefixes and standard data descriptors; ZIP64, split-disk and encrypted archive members fail with a readable error. Hub conversion algorithms are unchanged.
- Strengthened the gated first-install validator to require exact detected flash size and a complete table matching its profile before any future approved plan can write. No plans are approved; no write path was enabled.
- Serial log ingestion now buffers complete lines before redaction so a secret split across USB chunks is not partially shown. It discards overlong lines at 4,096 characters while preserving the 200,000-character log bound.
- Converter algorithms were not changed. Existing Hub/Android raster behavior, compression prototype and local companion models remain intact.

## Latest validation

- Full integration run (`CI=1 npm run test:all`): **100 Vitest tests**, production build, and **29 Chromium tests** passed on an isolated development server, including split-line serial redaction and the existing Android conversion golden comparisons.
- After adding backup identity-comparison cases, `npm test && npm run build` passed **101/101 Vitest tests** across 17 files and the production build. This test-only helper is not connected to the app UI, so Chromium was not repeated.
- Final exact flash-size-setting/model guard changes passed **36/36 focused installer, backup and serial tests** plus another production build.
- Current validation: full Vitest **106/106 across 17 files** and production build passed. Targeted Chromium checks **5/5** cover malformed local-header refusal and valid CBZ, image EPUB, ZIP compression and text-EPUB compression. The resume journal also passed **1/1** synthetic Chromium check for encryption, reload resume, wrong token/tab rejection and expiry cleanup.
- Synthetic 16 MiB backup exercise: **64 bounded reads, all chunk hashes verified in 250 ms**. This is mock-source code timing, not device I/O or physical performance.
- PWA app-shell test remains **1/1 passing** from the preceding checkpoint; PWA code did not change here.
- Updated [synthetic serial-console screenshot](screenshots/device-toolkit-serial-console-mobile.png). Other E2E screenshots were restored to the prior evidence state.

## Blockers and incomplete work

- **Device reads:** no real backup reader or UI is connected. Exact revision identity, board-specific read commands/port-open effects, protected data classification, approved unique per-device identity token and physical flash bounds still need owner acceptance. The resume vault is a tested local foundation, not an integrated capture flow.
- **Write and restore safety:** no approved install/downgrade plan, backup restore, stock recovery or post-write physical readback for any model. All remain locked.
- **Secure companion:** Master has reviewed the safety gate but has not selected a trusted browser transport/pairing contract. Live LAN operations remain disabled.
- **Converter parity:** archive preflight is stricter, but large-archive memory behavior, EPUB/CBZ writer validation, PDF/EPUB reader parity and Hub smart image compression remain incomplete. Existing Java2D sampling question and remaining Hub settings still await source-owner evidence.
- **Resources:** C3 package signing/trust handoff remains incomplete; production catalog stays empty.
- **Physical acceptance:** no reader, USB adapter, iPhone or simulator/firmware guest was used in this Website continuation. Browser mocks do not count as simulator or physical acceptance.

## Evidence and environment

- Test results and measured mock-capture timing are recorded in [TESTING.md](TESTING.md); the serial screenshot is tracked and synthetic. Detailed local test logs/traces are not archived separately.
- Cloud Environment remains restricted and exposes SSH port 22 only; no HTTP portal is configured for the pending private phone preview.
- Latest source checkpoint: `e414d8b3073a8726b69a772527f7dc863df9e861` on `codex/nooir-tools-parity`; archive-preflight code, tests and roadmap evidence are published. Device safety evidence was sent to [Master issue #2](https://github.com/toshio2011/nooir-website/issues/2#issuecomment-7438082342). Detailed test logs/traces remain unarchived. No uncommitted or unpublished changes remain in the worktree. No public deployment, production resource distribution, physical backup, flash write or recovery was performed.

## Next actions

1. Continue large-archive resource measurements and Hub EPUB/CBZ writer and smart-compression parity with synthetic inputs.
2. Integrate temporary chunks with a reviewed read-only capture source only after Master/C3 accept a unique device identity signal and exact read/reset contract.
3. Keep mobile PWA and companion reliability work moving without introducing unauthenticated device APIs; no new screenshot was needed for these parser/storage-only changes.
4. Continue the next converter parity item after publishing this checkpoint; no new device-contract response is requested by this converter change.

No approval is needed for local containers, fixtures or simulated browser tests. Owner-reviewed model contracts and physical acceptance remain prerequisites for live backup or any write/recovery action.
