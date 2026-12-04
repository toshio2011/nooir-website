# Nooir — Your reading ecosystem

This repository contains the official Nooir website and the early Nooir Tools Web Edition. The site is a static React + TypeScript + Vite app intended for GitHub Pages.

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
- Read-only Web Serial ESP chip and partition-table diagnostics.
- Read-only Web Serial diagnostics and a gated esptool-js adapter. Manual BIN downloads are available independently with a local exact-size/SHA-256 comparison against GitHub release metadata. Authenticated flashing remains locked because the common signed manifest, trusted key, and accepted device-specific install/recovery plans have not been supplied.
- Local raster images and CBZ/ZIP archives, image-only EPUB imports, and raster PDF pages in the local converter. Output options include XTC, XTCH, EPUB 2/3, CBZ and ZIP compression-only. A session Activity Queue supports progress and cancellation; finished XTC/XTCH files can be inspected locally.
- A Nooir Resources section with an empty versioned metadata catalog and planned same-origin HTTPS routes. C3 must approve the package format, compatibility, authenticity and install contracts before the site publishes resources.
- Public CORS-enabled article or manually pasted novel chapter URLs to reflowable EPUB 2/3. Fetches omit credentials and remain in the browser.

The browser edition is an initial slice. Implemented conversion paths have not yet passed shared Hub/browser golden-output comparisons, so they are prototypes rather than parity-complete features. Text EPUB rendering, Hub PDF behavior, automatic web chapter discovery, image extraction from web pages, manga panel detection/splitting, Panel Auto Fit, Context Peek, full-page overview, and the remaining Hub settings are incomplete. See [Nooir Tools Web Edition](docs/NOOIR_TOOLS_WEB_EDITION.md) for the evidence gates.

## Safety and privacy

Book files are processed locally. The site does not upload books to a Nooir server. Web URL mode makes an anonymous browser fetch only to the exact user-provided public HTTPS origin; browser CORS errors are surfaced and never bypassed. Firmware identities and partition layouts fail closed. No physical firmware writes or public firmware delivery are enabled.

See [firmware release and CORS contract](docs/INSTALLER_RELEASE_CONTRACT.md), [Nooir Resources contract](docs/RESOURCE_CATALOG_CONTRACT.md), [deployment notes](docs/DEPLOYMENT.md), and [license notices](LICENSES/README.md).
