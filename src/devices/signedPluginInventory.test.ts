import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifySignedPluginInventory, type PluginInventoryTrustAnchor } from "./signedPluginInventory";

const domain = Buffer.from("FOLIO-NOOIR-RESOURCE-CATALOG\0", "ascii");
const compatibility = {
  "reader-x4": { deviceId: "x4", firmwareId: "1.6.8-dev" },
  "reader-picco": { deviceId: "picco", firmwareId: "1.6.8-dev" },
};
const inventory = (version = "1.0.0") => Buffer.from(JSON.stringify({ schema: "nooir.plugin.inventory.v1", channel: "stable", plugins: [
  { id: "reader-meta", version, source: "nooir", devices: ["x4"], firmware: ["1.6.8-dev"],
    files: [{ name: "plugin.js", path: "assets/reader-meta/plugin.js", bytes: 3, sha256: "a".repeat(64) }],
    capabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] },
] }));

describe("Folio signed Plugin Hub inventory v1", () => {
  const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const spki = pair.publicKey.export({ format: "der", type: "spki" });
  const trustAnchor: PluginInventoryTrustAnchor = { keyId: createHash("sha256").update(spki).digest("hex"), spkiDerBase64: spki.toString("base64") };
  function bundle(payload: Buffer, sequence: bigint) {
    const sequenceBytes = Buffer.alloc(8); sequenceBytes.writeBigUInt64BE(sequence);
    const signedMessage = Buffer.concat([domain, Buffer.from([1]), sequenceBytes, Buffer.from(trustAnchor.keyId, "ascii"), payload]);
    const signature = sign("sha256", signedMessage, pair.privateKey);
    const envelope = Buffer.from(JSON.stringify({ schema: "nooir.plugin.inventory.signature.v1", sequence: sequence.toString(), keyId: trustAnchor.keyId,
      catalogSha256: createHash("sha256").update(payload).digest("hex"), signatureDerBase64: signature.toString("base64"),
      activation: "disabled-until-owner-approved" }));
    return { payloadBytes: payload, envelopeBytes: envelope, trustAnchor, channel: "stable" as const, compatibility };
  }

  it("verifies exact bytes and filters entries by explicit device and firmware IDs", () => {
    const verified = verifySignedPluginInventory(bundle(inventory(), 7n));
    expect(verified).toMatchObject({ sequence: "7", channel: "stable" });
    expect(verified.entriesByCompatibility["reader-x4"]).toMatchObject([{ id: "reader-meta", version: "1.0.0", declaredCapabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] }]);
    expect(verified.entriesByCompatibility["reader-picco"]).toEqual([]);
  });

  it("rejects signature, trust-key, envelope, and catalog-byte tampering", () => {
    const signed = bundle(inventory(), 8n);
    const changedPayload = inventory("2.0.0");
    expect(() => verifySignedPluginInventory({ ...signed, payloadBytes: changedPayload })).toThrow(/catalog digest/);
    const alteredEnvelope = Buffer.from(signed.envelopeBytes.toString().replace('"activation":"disabled-until-owner-approved"', '"activation":"enabled"'));
    expect(() => verifySignedPluginInventory({ ...signed, envelopeBytes: alteredEnvelope })).toThrow(/envelope is invalid/);
    expect(() => verifySignedPluginInventory({ ...signed, trustAnchor: { ...trustAnchor, keyId: "0".repeat(64) } })).toThrow(/key ID/);
    const brokenPayload = Buffer.from(signed.payloadBytes); brokenPayload[brokenPayload.length - 2] ^= 1;
    expect(() => verifySignedPluginInventory({ ...signed, payloadBytes: brokenPayload })).toThrow(/catalog digest/);
    const envelopeValue = JSON.parse(signed.envelopeBytes.toString()) as { signatureDerBase64: string };
    const wrongSignature = Buffer.from(envelopeValue.signatureDerBase64, "base64"); wrongSignature[wrongSignature.length - 1] ^= 1;
    const brokenEnvelope = Buffer.from(JSON.stringify({ ...envelopeValue, signatureDerBase64: wrongSignature.toString("base64") }));
    expect(() => verifySignedPluginInventory({ ...signed, envelopeBytes: brokenEnvelope })).toThrow(/signature did not verify/);
  });

  it("enforces a monotonic per-channel sequence and same-sequence byte identity", () => {
    const accepted = verifySignedPluginInventory(bundle(inventory(), 9n));
    expect(() => verifySignedPluginInventory({ ...bundle(inventory(), 8n), previousLedger: accepted })).toThrow(/rolled back/);
    expect(verifySignedPluginInventory({ ...bundle(inventory(), 9n), previousLedger: accepted }).signedDigest).toBe(accepted.signedDigest);
    expect(() => verifySignedPluginInventory({ ...bundle(inventory("2.0.0"), 9n), previousLedger: accepted })).toThrow(/rolled back/);
  });

  it("rejects an unapproved trust-key change even when its sequence increases", () => {
    const accepted = verifySignedPluginInventory(bundle(inventory(), 10n));
    const nextPair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const nextSpki = nextPair.publicKey.export({ type: "spki", format: "der" });
    const nextKeyId = createHash("sha256").update(nextSpki).digest("hex");
    const payloadBytes = inventory(); const sequenceBytes = Buffer.alloc(8); sequenceBytes.writeBigUInt64BE(11n);
    const signatureDerBase64 = sign("sha256", Buffer.concat([domain, Buffer.from([1]), sequenceBytes, Buffer.from(nextKeyId, "ascii"), payloadBytes]), nextPair.privateKey).toString("base64");
    const envelopeBytes = Buffer.from(JSON.stringify({ schema: "nooir.plugin.inventory.signature.v1", sequence: "11", keyId: nextKeyId,
      catalogSha256: createHash("sha256").update(payloadBytes).digest("hex"), signatureDerBase64, activation: "disabled-until-owner-approved" }));
    expect(() => verifySignedPluginInventory({ ...bundle(payloadBytes, 11n), envelopeBytes,
      trustAnchor: { keyId: nextKeyId, spkiDerBase64: nextSpki.toString("base64") }, previousLedger: accepted })).toThrow(/trust key changed/);
  });
});
