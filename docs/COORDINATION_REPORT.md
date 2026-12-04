# Workstream E checkpoint for master coordination

Date: 2026-12-04

## Completed in the website checkpoint

- Created the independent nooir-website static React/Vite application structure; active Folio Nooir, MihonNooir and emulator branches were not modified.
- Added the Nooir home, functional read-only installer UI, device catalogue, release feed, Nooir Hub downloads, guides and honest emulator Coming Soon state.
- Added Ed25519 manifest validation, SHA-256 verification, exact partition profiles, a real esptool-js adapter, readback verification logic and fail-closed tests.
- Added the initial local converter: image/CBZ/ZIP to XTC, XTCH, EPUB 2/3 or CBZ; ZIP compression-only; sequential Activity Queue; conversion preview and finished XTC/XTCH inspector.
- Added public CORS-enabled, manually supplied webpage/chapter URLs to text-only EPUB 2/3. No page access restriction is bypassed.
- Added Hub-derived settings and device profile references, explicit parity gaps, tests, license notices and static deployment notes.
- Validation: 27 Vitest tests, production build, and 6 Chromium Playwright tests pass.

## Contracts still needed from owners

- **Folio C3 owner:** publish the agreed authenticated manifest schema and Ed25519 public key/rotation policy. The current 1.6.7 release exposes only firmware.bin and SHA256SUMS.txt; there is no common signed manifest in the observed release.
- **Each device owner:** provide a reviewed first-install and recovery plan with exact model identity, partition layout, protected stock partitions, image kind, offsets, boot metadata and physical validation evidence. APPROVED_INSTALL_PLANS remains empty.
- **Nooir Hub owner:** agree the browser parity acceptance fixtures for EPUB/PDF, panel detection/splitting, Auto Fit, enlargement, Context Peek and full-page overview. This checkpoint ports XTC/XTCH encoding and grayscale dithering, but not those higher-level workflows.
- **Release delivery:** GitHub release metadata is browser CORS-readable; the binary asset redirect is not readable for browser checksum verification. Proposed route: verify at build time and mirror approved public assets onto the same-origin Pages host. This is not enabled.

## Guardrails and preview

No physical writes, public flashing service, release asset mirror, GitHub Pages deployment or active branch modifications occurred. Current Hub v1.0.22 Android is signed; Windows preview assets are unsigned. The Web Emulator remains Coming Soon while ROM redistribution and boot compatibility blockers remain.

The cloud environment currently exposes no HTTP preview portal. A private preview can be offered after its port 5173 is added as a preview portal in the environment settings. See DEPLOYMENT.md.
