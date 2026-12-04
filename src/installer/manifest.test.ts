import { describe, expect, it } from "vitest";
import { canonicalManifestPayload, sha256Hex, verifyArtifactBytes, verifySignedManifest } from "./manifest";

const payload = {
  schemaVersion: 1 as const,
  repository: "toshio2011/folio-nooir",
  tag: "1.0.0",
  channel: "stable" as const,
  createdAt: "2026-10-01T00:00:00Z",
  artifacts: [{ deviceId: "x4" as const, filename: "firmware.bin", kind: "first-install" as const, sha256: "0".repeat(64), size: 3, version: "1.0.0", channel: "stable" as const }],
};
function base64(bytes: Uint8Array): string { return btoa(String.fromCharCode(...bytes)); }

describe("authenticated release contract", () => {
  it("rejects unsigned manifests when no trusted release key is configured", async () => {
    const raw = JSON.stringify({ keyId: "release-1", payload, signature: base64(new Uint8Array(64)) });
    await expect(verifySignedManifest(raw)).rejects.toThrow(/not trusted/);
  });
  it("verifies an Ed25519 manifest pinned to a test public key", async () => {
    const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
    const signature = new Uint8Array(await crypto.subtle.sign("Ed25519", pair.privateKey, new TextEncoder().encode(canonicalManifestPayload(payload))));
    const raw = JSON.stringify({ keyId: "test", payload, signature: base64(signature) });
    const result = await verifySignedManifest(raw, { trustedKeys: { test: base64(rawKey) }, tag: "1.0.0" });
    expect(result.verified).toBe(true);
    await expect(verifySignedManifest(raw, { trustedKeys: { test: base64(rawKey) }, tag: "other" })).rejects.toThrow(/tag does not match/);
  });
  it("checks release artifact size and SHA-256", async () => {
    const bytes = new TextEncoder().encode("abc");
    expect(await sha256Hex(bytes)).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    await expect(verifyArtifactBytes({ ...payload.artifacts[0]!, size: 3, sha256: await sha256Hex(bytes) }, bytes)).resolves.toBeUndefined();
    await expect(verifyArtifactBytes({ ...payload.artifacts[0]!, size: 4, sha256: await sha256Hex(bytes) }, bytes)).rejects.toThrow(/size/);
    await expect(verifyArtifactBytes({ ...payload.artifacts[0]!, size: 3, sha256: "0".repeat(64) }, bytes)).rejects.toThrow(/checksum/);
  });
});
