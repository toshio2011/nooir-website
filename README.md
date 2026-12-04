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
- Authenticated firmware-manifest validation and a real esptool-js flash adapter. Firmware downloads and all write paths remain locked because the common signed release manifest, trusted key, and accepted device-specific first-install plans have not been supplied.
- Local raster images and CBZ/ZIP archives to XTC, XTCH, EPUB 2, EPUB 3, or CBZ; archive compression-only; a session Activity Queue; conversion preview; and inspection of finished XTC/XTCH files.
- Public CORS-enabled article or manually pasted novel chapter URLs to reflowable EPUB 2/3. Fetches omit credentials and remain in the browser.

The browser edition is an initial slice. Local EPUB and PDF rendering, automatic chapter discovery, image extraction from web pages, manga panel detection/splitting, Panel Auto Fit, Context Peek, full-page overview, and the remaining Hub conversion settings are not yet at parity; the UI says so. See [Nooir Tools Web Edition](docs/NOOIR_TOOLS_WEB_EDITION.md).

## Safety and privacy

Book files are processed locally. The site does not upload books to a Nooir server. Web URL mode makes an anonymous browser fetch only to the exact user-provided public HTTPS origin; browser CORS errors are surfaced and never bypassed. Firmware identities and partition layouts fail closed. No physical firmware writes or public firmware delivery are enabled.

See [firmware release and CORS contract](docs/INSTALLER_RELEASE_CONTRACT.md), [deployment notes](docs/DEPLOYMENT.md), and [license notices](LICENSES/README.md).
