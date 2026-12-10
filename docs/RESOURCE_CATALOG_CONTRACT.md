# Nooir Resources — C3 AssetCatalog and website distribution

> **Superseded ownership proposal (2026-12-10).** Folio Nooir is the canonical resource inventory and download-asset owner. See [Folio Nooir PR #50](https://github.com/toshio2011/folio-nooir/pull/50). That PR is review-only and has no approved production catalog, signature, release endpoint or installation enablement. This document's separate Website-owned distribution envelope and mirrored asset routes are not accepted and must not be implemented as an independent resource collection. The Website should become a client of the accepted Nooir-owned catalog and link to its approved immutable assets after those gates pass. The C3 AssetCatalog v1 notes below remain historical protocol compatibility evidence only.

## Upstream contract reviewed

This historical prototype follows the corrected Folio Nooir [AssetCatalog v1 contract at `198e4f7a`](https://github.com/toshio2011/folio-nooir/blob/198e4f7a31742481584e4f0c8cdf2850325e514a/docs/asset-catalog-contract-v1.md) and its [distribution security profile at `27af3a9`](https://github.com/toshio2011/folio-nooir/blob/27af3a945cee76e0a642db4e970eec31d6360fa7/docs/asset-catalog-contract-v1.md#distribution-authenticity-and-installer-requirements). C3 owns pack formats, generators, device compatibility, trust policy, validation and installation. Folio Nooir now owns the canonical inventory and approved asset distribution; the Website consumes them after acceptance.

The website parser validates C3 `AssetCatalog` wire fields for development, but the separate Website distribution envelope described below was only a proposal. Do not create mirrored package assets or publish that envelope. A Website client integration needs an accepted Nooir-owned catalog and trust contract; production resource listing and download stay disabled until it exists.

## Wire format and bounds

The site parser uses C3 AssetCatalog v1 fields and validation rules:

- Root fields: `schema: 1`, `kind`, `channel`, 40-character lowercase hex `revision`, `format: 1`, `requires: 0`, `notices: "notices.json"`, `sources: "sources.json"`, and `entries`.
- Translation catalogs also require the exact 64-character source-template and ordered-keyset hashes. They are fetched only through the hash-pinned discovery route.
- Entries contain C3 `code`, `bytes`, and lowercase SHA-256. Translation entries also have a display `name`; `previous` is optional.
- Catalog bodies are limited to 8 KiB. Hyphenation catalogs have at most nine entries (or one Finnish supplement entry); translation catalogs have at most 48. Assets are limited to 262,144 bytes.
- Duplicate or case-colliding language codes, unsupported hyphenation codes, built-in English, unknown fields, wrong kinds/channels, invalid checksums, and conflicting previous hashes are rejected.
- The corrected C3 contract confirms the exact CPHY v1 registry: `de`, `es`, `fi`, `fr`, `it`, `pl`, `ru`, `sv`, and `uk`. Finnish is included in the normal nine-entry catalog; the legacy one-entry Finnish discovery path remains. Portuguese is rejected.

These manifests are currently labeled `unsigned-build-output`. A digest can detect a changed download, but cannot authenticate its publisher. No remote installation or device CORS endpoint is enabled.

## C3 discovery and website distribution paths

The C3 paths below are relative to the GitHub Pages project base at `/nooir-website/`:

| Purpose | Relative path |
|---|---|
| C3 stable hyphenation catalog | `resources/catalogs/stable/hyphenation.json` |
| C3 RC hyphenation catalog | `resources/catalogs/rc/hyphenation.json` |
| Legacy Finnish supplement | `resources/catalogs/{stable\|rc}/hyphenation/fi.json` |
| C3 translation catalog | `resources/catalogs/{stable\|rc}/translation/{source-sha256}/{keyset-sha256}.json` |
| C3 hyphenation payload | `resources/snapshots/{revision}/hyphenation/{asset-sha256}.cphyph` |
| C3 translation payload | `resources/snapshots/{revision}/translation/{asset-sha256}.yaml` |
| Website pack distribution | `resources/packs/{category}/{id}/{version}/{sha256}.{ext}` |
| Manual offline bundle | `resources/packs/offline-bundle/{id}/{version}/{sha256}.zip` |

C3's corrected contract settles the path boundary: firmware catalogs retain their `resources/snapshots/{revision}/{kind}/{sha256}` assets, while the signed website envelope uses its own versioned `resources/packs/{category}/{id}/{version}/{filename}` routes. Website package filenames include the full content SHA-256. Any website copy must be byte-identical to the corresponding C3 snapshot payload; never replace bytes behind a revision/hash URL. Each website entry must bind its pack category and ID, version, exact size/hash, C3 catalog revision and entry identity, exact device/firmware compatibility, license/notices/source provenance, install path, and human-facing manual instructions. The offline ZIP is outside the firmware `AssetCatalog`, stays manual-only, and remains marked incomplete until C3 supplies a complete compatible bundle. The proposed HTTPS origin is `https://toshio2011.github.io/nooir-website/`; C3 confirmation of its device allowlist is pending. TLS, cache, MIME, range, CORS and device-fetch behavior still need validation after Pages is configured.

## Distribution security profile reviewed

The C3 profile at `27af3a9` confirms that the firmware `AssetCatalog` does not authenticate catalogs, choose a trusted host, enforce redirect rules or install packages. A future website index must be signed separately, and its trust anchor must be provisioned independently from that index. The signed bytes must cover compatibility, immutable paths, format/resource identity, exact size and digest, install destination, notices and provenance. Every package needs source commit/tree, generator identity/version/digest, input hashes, output hash/size, license and notices. The offline ZIP must identify its contents and retain its incomplete state.

For device installation, the origin allowlist belongs to firmware; catalog-selected hosts and cross-origin redirects are rejected. Assets must be streamed within firmware limits, revalidated by the existing resource parser, staged to an inactive bank, and atomically committed with the old bank retained for rollback. The website agrees to keep direct installation disabled until that complete path is independently validated.

Master has agreed to an offline signing key and Website verification against an owner-approved public key. The exact canonical signed envelope, algorithm, key ID, trust-anchor delivery, and rotation/revocation rules are still not published here; the earlier canonical JSON + detached Ed25519 suggestion remains a proposal, not a production setting. No production key or verifier is configured. Candidate package bytes/hashes and device/runtime acceptance are additional gates.

## Resource behavior and installation notes

- Interface language files are flat UTF-8 YAML written by the device to `/.crossink/languages/<lowercase-code>.yaml`. C3 checks the language identity, source template, ordered keyset, UTF-8, keys, formatting strings and 64 KiB slot limit.
- Hyphenation files are CPHY v1 with a 24-byte little-endian header, Liang payload and CRC32, copied to `/.crossink/hyphenation/hyph-<code>.cphyph`. C3 validates and stages them before switching the active bank.
- English interface and Liang hyphenation data remain built in. The corrected C3 contract at `198e4f7a` confirms the normal nine-pack set: `de`, `es`, `fi`, `fr`, `it`, `pl`, `ru`, `sv`, and `uk`; Portuguese is not supported. The one-entry Finnish path is a compatibility route for older catalogs, not a separate current pack.
- Font packs are pending C3/S3 agreement. The generated offline ZIP is explicitly `complete: false` while compatible fonts are missing and is unsigned. Neither belongs in a populated AssetCatalog v1 download list.

### Dictionary package boundary (pending C3 confirmation)

The reader-side format is known, but there is no accepted website dictionary-package schema yet. A candidate dictionary must preserve one StarDict directory containing an uncompressed `.idx`, its matching `.dict` or `.dict.dz`, and optional `.ifo`; `.syn` is ignored and the reader-generated `.qidx` must not be shipped as authored content. Manual installation is to copy that directory to `/dictionaries/<folder>/` (or `/.dictionaries/<folder>/` on firmware builds using the hidden path). The website must not repack, rename, or advertise a dictionary until C3 confirms the exact package wrapper, firmware/device compatibility, per-file and aggregate size limits, redistribution license, provenance fields, and whether `.ifo` is required. Keep download buttons absent until those fields can be verified. The local synthetic dictionary ZIP exercises only bounded download and SHA-256 behavior; it is not a StarDict dictionary and is not installable.

### Font candidate review status

The immutable CrossPoint `sd-fonts-m1-b4-r14` release contains NotoSerif (source family Noto Serif) and Bitter as CPFONT v4 outputs in six sizes (8, 10, 12, 14, 16, 18). Their release manifest CRCs, binary headers, individual sizes, SHA-256 digests and bundled license/notices were checked locally; the 12 files total 7,272,040 bytes. This is a source candidate only: C3/S3 have not accepted the exact build inputs, Nooir firmware compatibility, provenance binding, or redistribution route. Lexend Deca is absent from that generated release; do not substitute LexicaUltralegible. No binary is included in the website source or production catalog pending C3/S3 review.

## Empty state and coordination items

The active C3 workstream has prepared a reproducible development candidate with 30 language packs, nine hyphenation packs and an incomplete offline ZIP. The issue body gives its current compatibility as `x3`, `x4` (original X4), and exact firmware `1.6.8-dev`. These values apply only to that candidate; X4 Pro, X4 Classic, Picco and other profiles are not advertised. The candidate is unsigned development output and has not been accepted as a production website catalog. The website keeps its production package list empty and includes no candidate payloads.

The stable translation route also needs the exact firmware source-template and ordered-keyset hashes for the `1.6.8-dev` candidate. The corrected published contract explains the validation model but does not pin the pair for this candidate. The site therefore does not guess those hashes or fetch a translation catalog yet.

Manual instructions must ship with the signed website distribution metadata and match the C3 manager. Language YAML is copied to `/.crossink/languages/<lowercase-code>.yaml`. CPHY is copied to `/.crossink/hyphenation/hyph-<code>.cphyph`; the device validates the trie, stages it in an inactive bank and commits only after validation. The offline ZIP remains manual browser download only and must be labeled incomplete while compatible fonts are unavailable.

The website response is being coordinated in [Issue #1](https://github.com/toshio2011/nooir-website/issues/1), with C3's active resource workstream as the source of truth. C3's security-profile reply is [here](https://github.com/toshio2011/nooir-website/issues/1#issuecomment-7431081832); the website's package handoff request is [here](https://github.com/toshio2011/nooir-website/issues/1#issuecomment-7431228136), and its security-profile response/proposed origin is [here](https://github.com/toshio2011/nooir-website/issues/1#issuecomment-7431334772). Remaining decisions:

1. Supply stable/RC catalog files, candidate package bytes and hashes from a clean, exact source revision, plus the `notices.json` and `sources.json` provenance.
2. Pin the translation source/keyset pair for firmware `1.6.8-dev` and confirm every package's exact compatibility as X3/original X4 + `1.6.8-dev`.
3. Accept the website distribution envelope independently of C3 firmware `AssetCatalog`; use the contract's hash-named versioned `resources/packs/{category}/{id}/{version}/{filename}` routes and verify every package against its C3 snapshot bytes.
4. Define the signed index bytes/canonicalization, signature algorithm, key ID, trust-anchor distribution, key rotation/revocation and authenticity labels before accepting production metadata. Canonical JSON plus detached Ed25519 is the current proposal, not an accepted contract.
5. Confirm the `notices.json` and `sources.json` publication locations and signed provenance.
6. Agree the allowlisted HTTPS origin and response behavior before any on-device fetch is enabled.

The website branch contains this reconciliation report for the ongoing C3 integration. The corrected `198e4f7a` wire-format contract and `27af3a9` security profile are the reviewed C3 references. The PR #3 review archive now supplies the candidate bytes; see the latest evidence below. Resource downloads and direct installation remain unpublished until the signed catalog trust contract, C3/S3 acceptance and remaining compatibility gates are accepted.

## PR #3 current candidate evidence (2026-12-10)

Reviewed the exact PR head `fd2009a42ae424de985ef3547e17f098005595d4` without merging it or copying its resources into production paths. The nested `candidate.tar.gz` SHA-256 is `ad1d6fe3cd014373b8f2146ffea05f0812360045c3a5a4b7bfe070c1fa21e83f`; it declares source commit `d47c2952ae49b0d46b60775ef92dc117881ecba0`, tree `d3578aa09169e0f9825e215040c0218b746c66ea`, firmware `1.6.8-dev`, and compatibility limited to X3/original X4. Its 40 payload references (30 language, nine CPHY, one offline ZIP) all match their declared exact sizes and SHA-256 values. The archive's internal `SHA256SUMS.txt` verifies every listed file, and its two retained license/notice files are MIT and Typst Hypher. The 459,191-byte offline ZIP has 45 members and remains explicitly incomplete while compatible fonts are missing. The candidate manifest is explicitly unsigned, its catalog is draft metadata, and online installation remains disabled.

This proves archive integrity and metadata consistency for that review candidate. It does not authenticate the publisher, establish final package/device acceptance, validate a complete offline bundle or authorize distribution. The production catalog stays empty. Signing is reserved for an offline key after C3/Master publish the canonical envelope, algorithm, key identifier and independently provisioned approved trust anchor with rotation/revocation semantics. Website review code validates compatibility and metadata only; unsigned resources remain unavailable as production downloads.
