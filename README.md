# Nooir — Your reading ecosystem

This repository contains the official Nooir website, Nooir Tools Web Edition and the synthetic Device Companion workspaces. The site is a static React + TypeScript + Vite app intended for GitHub Pages.

## Develop

~~~
npm ci
npm run dev
~~~

Run the full local validation suite with npm run test:all. Playwright uses /usr/bin/chromium when present and otherwise uses its installed Chromium.

For a GitHub Pages project site, build with:

~~~
VITE_BASE_PATH=/nooir-website/ npm run build
~~~

The compiled site is written to dist/. No GitHub Pages publishing workflow is enabled in this checkpoint.

## Current scope

- Responsive home, installation guide, Nooir Hub links, device catalogue, release notes, guides, and the honest Web Emulator “Coming soon” state.
- Read-only Web Serial chip/flash-size/partition diagnostics, checksummed browser-local backup containers, an isolated opt-in encrypted temporary resume journal with no live reader connection, and a receive-only serial console with baud selection, pause/filter controls and bounded sanitized log export.
- Read-only Web Serial diagnostics and a gated esptool-js adapter. Manual BIN downloads are available independently with a local exact-size/SHA-256 comparison against GitHub release metadata. Authenticated flashing remains locked because the common signed manifest, trusted key, and accepted device-specific install/recovery plans have not been supplied.
- Local raster images and CBZ/ZIP archives, image-only EPUB imports, and raster PDF pages in the local converter. Output options include XTC, XTCH, EPUB 2/3, CBZ and ZIP compression-only. A session Activity Queue supports progress and cancellation; finished XTC/XTCH files can be inspected locally.
- A Nooir Resources section that points to Folio Nooir's canonical resource inventory. PR #50 is review-only and does not provide an approved production catalog or download endpoint; the Website has no independent package collection and keeps downloads disabled.
- Public CORS-enabled article or manually pasted novel chapter URLs to reflowable EPUB 2/3. Fetches omit credentials and remain in the browser.

The verified conversion subset has Android/Chromium golden parity on synthetic raster and panel fixtures. Broader EPUB and CBZ writer compatibility, text-based EPUB conversion, PDF parity and Hub smart image-page compression remain incomplete. Compression-only preserves archive member bytes and valid EPUB packaging; it does not claim Hub smart-compression parity. See [Nooir Tools Web Edition](docs/NOOIR_TOOLS_WEB_EDITION.md) and [validation evidence](docs/TESTING.md).

Companion Bookshelf, journal, metadata and settings are synthetic or browser-local. Master has reviewed Device Toolkit safety gates, while secure transport/pairing decisions remain pending. USB diagnostics are read-only; backup containers are integrity-only, unauthenticated, and explicitly non-restorable. The encrypted resume journal is a prototype foundation with a fixture identity token; it is not connected to device reads or backup export. No live flash backup reader, connected data backup, or LAN operation is enabled. Flash and recovery writes remain locked. The private phone preview requires an HTTP preview portal that this environment does not currently expose. See the [device communication proposal](docs/DEVICE_COMMUNICATION_CONTRACT_PROPOSAL.md), [Device Toolkit roadmap](docs/DEVICE_TOOLKIT_ROADMAP.md), and [upstream toolkit audit](docs/DEVICE_TOOLKIT_UPSTREAM_AUDIT.md).

## Safety and privacy

Book files are processed locally. The site does not upload books to a Nooir server. Web URL mode makes an anonymous browser fetch only to the exact user-provided public HTTPS origin; browser CORS errors are surfaced and never bypassed. Firmware identities and partition layouts fail closed. No physical firmware writes or public firmware delivery are enabled.

See [firmware release and CORS contract](docs/INSTALLER_RELEASE_CONTRACT.md), [resource ownership handoff](docs/RESOURCE_CATALOG_CONTRACT.md), [deployment notes](docs/DEPLOYMENT.md), and [license notices](LICENSES/README.md).
