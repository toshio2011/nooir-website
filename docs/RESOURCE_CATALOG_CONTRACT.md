# Nooir Resources — C3 AssetCatalog integration

## Upstream contract reviewed

This integration follows the Folio Nooir resource contract published at [C3 contract checkpoint `7a81bdf8`](https://github.com/toshio2011/folio-nooir/blob/7a81bdf8a8daf028d954d07183c7755c85ecf6ac/docs/integration/FOLIO_NOOIR_RESOURCE_PACK_CONTRACT_2026-12-04.md) and the `lib/AssetCatalog` implementation at that same checkpoint. C3 owns pack formats, generators, compatibility, trust policy, validation and installation. The website owns catalog delivery and manual downloads.

The former website-only `catalog.v1.json` envelope has been removed. The C3 firmware `AssetCatalog` remains authoritative for pack identities, formats, source/keyset checks, hashes and immutable asset paths. A website distribution index may wrap those C3 entries with human-facing version and exact device/firmware eligibility, but it must remain a separate signed distribution layer; firmware must never consume the website envelope directly without an explicit adapter.

## Wire format and bounds

The site parser uses C3 AssetCatalog v1 fields and validation rules:

- Root fields: `schema: 1`, `kind`, `channel`, 40-character lowercase hex `revision`, `format: 1`, `requires: 0`, `notices: "notices.json"`, `sources: "sources.json"`, and `entries`.
- Translation catalogs also require the exact 64-character source-template and ordered-keyset hashes. They are fetched only through the hash-pinned discovery route.
- Entries contain C3 `code`, `bytes`, and lowercase SHA-256. Translation entries also have a display `name`; `previous` is optional.
- Catalog bodies are limited to 8 KiB. Hyphenation catalogs have at most nine entries (or one Finnish supplement entry); translation catalogs have at most 48. Assets are limited to 262,144 bytes.
- Duplicate or case-colliding language codes, unsupported hyphenation codes, built-in English, unknown fields, wrong kinds/channels, invalid checksums, and conflicting previous hashes are rejected.

These manifests are currently labeled `unsigned-build-output`. A digest can detect a changed download, but cannot authenticate its publisher. No remote installation or device CORS endpoint is enabled.

## Canonical discovery and immutable asset paths

The C3 paths below are relative to the GitHub Pages project base at `/nooir-website/resources/`:

| Purpose | C3 path |
|---|---|
| Stable hyphenation catalog | `catalogs/stable/hyphenation.json` |
| RC hyphenation catalog | `catalogs/rc/hyphenation.json` |
| Finnish supplement | `catalogs/{stable\|rc}/hyphenation/fi.json` |
| Translation catalog | `catalogs/{stable\|rc}/translation/{source-sha256}/{keyset-sha256}.json` |
| Hyphenation payload | `snapshots/{revision}/hyphenation/{asset-sha256}.cphyph` |
| Translation payload | `snapshots/{revision}/translation/{asset-sha256}.yaml` |

The website derives each payload path from the accepted C3 revision, kind and entry hash. It does not trust an arbitrary URL in catalog JSON. The offline ZIP is not an `AssetCatalog` entry; its proposed manual-only route is `bundles/{revision}/{sha256}.zip`. Every immutable URL includes a revision and full content SHA-256, and bytes are never replaced behind a published URL. A separate signed website index must bind each C3 catalog revision to its exact `compatibleDeviceIds`, `compatibleFirmware`, C3 entry hashes, and installation notes. For GitHub Pages, the intended HTTPS origin is `https://toshio2011.github.io/nooir-website/`; live TLS, cache, MIME, range, CORS and device-fetch behavior still need validation after Pages is configured.

## Resource behavior and installation notes

- Interface language files are flat UTF-8 YAML written by the device to `/.crossink/languages/<lowercase-code>.yaml`. C3 checks the language identity, source template, ordered keyset, UTF-8, keys, formatting strings and 64 KiB slot limit.
- Hyphenation files are CPHY v1 with a 24-byte little-endian header, Liang payload and CRC32, copied to `/.crossink/hyphenation/hyph-<code>.cphyph`. C3 validates and stages them before switching the active bank.
- English interface and Liang hyphenation data remain built in. C3's latest resource-workstream follow-up aligns the generated nine-pack set to `de`, `es`, `fi`, `fr`, `it`, `pl`, `ru`, `sv`, and `uk`; the legacy one-entry Finnish discovery route remains for compatibility ([C3 follow-up](https://github.com/toshio2011/nooir-website/issues/1#issuecomment-7410686982)). This supersedes the stale `pt`/Finnish supplemental-only allowlist in the earlier contract source checkpoint.
- Font packs are pending C3/S3 agreement. The generated offline ZIP is explicitly `complete: false` while compatible fonts are missing and is unsigned. Neither belongs in a populated AssetCatalog v1 download list.

## Empty state and coordination items

The active C3 workstream has prepared a reproducible development candidate with 30 language packs, nine hyphenation packs and an incomplete offline ZIP. The issue body gives its current compatibility as `x3`, `x4` (original X4), and exact firmware `1.6.8-dev`. These values apply only to that candidate; X4 Pro, X4 Classic, Picco and other profiles are not advertised. The candidate is unsigned development output and has not been accepted as a production website catalog. The website keeps its production package list empty and includes no candidate payloads.

The stable translation route also needs the exact firmware source-template and ordered-keyset hashes. The published contract explains the validation model but does not pin the supported pair for this candidate. The site therefore does not guess those hashes or fetch a translation catalog yet.

Manual instructions must ship with the signed website distribution metadata and match the C3 manager. Language YAML is copied to `/.crossink/languages/<lowercase-code>.yaml`. CPHY is copied to `/.crossink/hyphenation/hyph-<code>.cphyph`; the device validates the trie, stages it in an inactive bank and commits only after validation. The offline ZIP remains manual browser download only and must be labeled incomplete while compatible fonts are unavailable.

The website response is being coordinated in [Issue #1](https://github.com/toshio2011/nooir-website/issues/1), with C3's active resource workstream as the source of truth. Remaining decisions:

1. Supply stable/RC catalog files and immutable package bytes from a clean, exact source revision.
2. Pin the translation source/keyset pair and confirm firmware `1.6.8-dev`'s compatible codes.
3. Define a signed website distribution envelope that includes exact device/firmware compatibility, C3 catalog revision/hash, package size/hash, immutable path, install destination and manual instructions. Keep the C3 firmware `AssetCatalog` separate.
4. Define signature algorithm, canonicalization, trust-anchor distribution, key rotation/revocation and authenticity labels before accepting production metadata.
5. Confirm the `notices.json` and `sources.json` publication locations and signed provenance.
6. Agree the allowlisted HTTPS origin and response behavior before any on-device fetch is enabled.

The website branch contains this reconciliation report for the ongoing C3 integration. Issue #1 is used as the existing coordination thread at the user's request. Resource downloads and direct installation remain unpublished until the candidate is accepted and the coordination gates above are resolved.
