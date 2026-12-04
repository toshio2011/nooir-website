/**
 * Production trust is intentionally empty until the C3 release owner publishes
 * the signing key through the shared release contract. Never replace this with
 * a key copied from an unsigned firmware asset.
 */
export const TRUSTED_RELEASE_KEYS: Readonly<Record<string, string>> = Object.freeze({});

export const RELEASE_REPOSITORY = "toshio2011/folio-nooir";
export const RELEASE_MANIFEST_ASSET = "nooir-release-manifest.json";
