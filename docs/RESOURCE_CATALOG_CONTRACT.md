# Nooir Resources distribution contract

## Ownership and current state

C3 owns resource formats, pack generation, compatibility rules, signing and device installation behavior. This site owns the static catalog, release distribution and manual download/verification experience. The website does not create or transform language, hyphenation, font or offline packs. It does not copy CrossInk's catalog or assets.

The website currently ships an empty metadata catalog at `public/resources/catalog.v1.json` (schema version 1, catalog version `0.0.0`, zero resources). No resource package or direct device install endpoint is published. Entries remain disabled until C3 supplies and accepts the metadata and authenticity contract.

The Folio Nooir repository has GitHub Issues and Discussions disabled, so this proposal has not been sent through either tracker. It remains a website-side draft pending C3 review through an active coordination channel; the catalog stays empty in the meantime.

## Website metadata envelope proposal

`src/resources/catalog.ts` validates only distribution metadata. Each proposed entry contains:

- stable package id, title, category and immutable package version;
- one or more exact canonical device ids and firmware versions supplied by C3;
- exact byte size and SHA-256 for the opaque package bytes;
- a versioned relative asset path, license and C3-written installation steps.

The site allowlists known device ids, requires explicit device/firmware compatibility, caps each package at 128 MiB for bounded local verification, rejects duplicate id/version pairs, and requires the path to match `<category>/<id>/<version>/<filename>` under same-origin `resources/packs/`. The site does not interpret a `.pack` or ZIP payload. This envelope is a proposal; C3 must confirm field names, compatibility semantics and whether an authenticated/signed catalog is required before entries are published.

## Static HTTPS route plan

For a GitHub Pages project site, the planned catalog URL is:

`https://toshio2011.github.io/nooir-website/resources/catalog.v1.json`

Versioned immutable assets are planned below:

`https://toshio2011.github.io/nooir-website/resources/packs/<category>/<id>/<version>/<filename>`

These are route proposals for distribution metadata and bytes only, not a resource file format or a claim that GitHub Pages is already live. The deployment origin and every real response still need validation after an approved Pages setup. The current environment cannot reach the planned hostname, so it has not verified GitHub Pages TLS, MIME, caching, range requests or browser/device CORS behavior.

Because the web app and these assets share an HTTPS origin, ordinary same-origin page downloads need no CORS permission. Direct on-device fetching from another origin would need an explicit CORS contract for the actual firmware clients, including exact allowed origin(s), `GET`/`HEAD` and `OPTIONS`, content type, cache policy and maximum response size. No such client contract is published yet; direct installation remains unimplemented.

## Integrity, authenticity and manual installation

The browser can compare a user-saved file's filename, exact size and SHA-256 to the versioned catalog. This detects transfer corruption but does not authenticate the catalog itself. C3 must provide its trust root, signing scheme, key rotation/revocation policy, and installation/recovery instructions before the website can present a package as authenticated or install it directly.

The current experience intentionally supports no install button because the catalog has no entries. Once an accepted entry exists, the site can provide a manual download, display its exact compatibility and installation notes, and verify a saved file locally. Device-specific direct install is a later feature gated by C3's client, signature and recovery contracts.
