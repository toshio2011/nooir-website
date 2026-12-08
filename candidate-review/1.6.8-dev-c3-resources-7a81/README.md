# C3 resource review candidate

This branch carries an unsigned development candidate for Website review only.

- Source: `toshio2011/folio-nooir` commit `7a81bdf8a8daf028d954d07183c7755c85ecf6ac`, tree `97085ee8ebad672fd6f439566eddacbfd9a870a7` (clean published source).
- Target: X3 and original X4; firmware `1.6.8-dev`.
- Contents: 30 language YAML packs, nine CPHY v1 packs, and one incomplete offline ZIP.
- The package preserves licenses, source and generator provenance, manifests, and individual SHA-256 checksums.
- Authentication status: unsigned. This is not an approved production catalog or release. Online installation remains disabled.

The archive is base64 encoded to preserve the exact candidate bytes in the review branch. Decode and verify it before extraction:

```sh
base64 -d candidate.tar.gz.base64 > candidate.tar.gz
echo "b366e41407f4fe70f07aa1fba06b4dbad90531032d58dba3b01abc6b73ee13c0  candidate.tar.gz" | sha256sum -c -
tar -xzf candidate.tar.gz
```

The archive SHA-256 is `b366e41407f4fe70f07aa1fba06b4dbad90531032d58dba3b01abc6b73ee13c0`. Its internal `SHA256SUMS.txt` verifies every distribution file (except the checksum file itself). The Website catalog remains a `.draft`; no production resource path or catalog was changed.
