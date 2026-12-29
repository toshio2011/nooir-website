import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadSignedPluginInventory } from "./signedPluginInventoryProvider";

const domain = Buffer.from("FOLIO-NOOIR-RESOURCE-CATALOG\0", "ascii");
const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const spki = pair.publicKey.export({ format: "der", type: "spki" });
const keyId = createHash("sha256").update(spki).digest("hex");
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const compat = { "device-x4": { deviceId: "x4", firmwareId: "1.6.8" } };
const content = JSON.stringify({ schema: "nooir.plugin.inventory.v1", channel: "stable", plugins: [
  { id: "sample", version: "1.0.0", source: "nooir", devices: ["x4"], firmware: ["1.6.8"],
    files: [{ name: "plugin.js", path: "sample/plugin.js", bytes: 5, sha256: "a".repeat(64) }], capabilities: ["ReaderMetadataRead"] },
] });
function signed(sequence: bigint, payload = Buffer.from(content)) {
  const seq = Buffer.alloc(8); seq.writeBigUInt64BE(sequence);
  const signature = sign("sha256", Buffer.concat([domain, Buffer.from([1]), seq, Buffer.from(keyId, "ascii"), payload]), pair.privateKey);
  const envelope = Buffer.from(JSON.stringify({ schema: "nooir.plugin.inventory.signature.v1", sequence: sequence.toString(), keyId,
    catalogSha256: sha(payload), signatureDerBase64: signature.toString("base64"), activation: "disabled-until-owner-approved" }));
  return { payload, envelope };
}
const dirs: string[] = [];
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true }); });

describe("owner relay signed Plugin Hub source adapter", () => {
  it("loads immutable HTTPS bytes, verifies/filter inventory, and persists anti-rollback state", async () => {
    const dir = await mkdtemp(join(tmpdir(), "nooir-plugin-ledger-")); dirs.push(dir);
    const bundle = signed(12n); const requests: string[] = [];
    const fetcher = (async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : input.toString()); requests.push(url.href);
      const bytes = url.pathname.endsWith("/inventory.json") ? bundle.payload : bundle.envelope;
      return new Response(bytes, { status: 200, headers: { "content-length": String(bytes.byteLength) } });
    }) as typeof fetch;
    const source = { payloadUrl: "https://catalog.example/0123456789abcdef0123456789abcdef01234567/inventory.json",
      envelopeUrl: "https://catalog.example/0123456789abcdef0123456789abcdef01234567/signature.json", allowedOrigins: ["https://catalog.example"],
      trustAnchor: { keyId, spkiDerBase64: spki.toString("base64") }, channel: "stable" as const, compatibility: compat, ledgerPath: join(dir, "ledger.json") };
    const result = await loadSignedPluginInventory(source, fetcher);
    expect(result.entriesByCompatibility["device-x4"]?.map((entry) => entry.id)).toEqual(["sample"]);
    expect(requests).toHaveLength(2);
    expect(JSON.parse(await readFile(source.ledgerPath, "utf8"))).toMatchObject({ sequence: "12", keyId, signedDigest: result.signedDigest });
    await expect(loadSignedPluginInventory(source, (async (input: RequestInfo | URL) => {
      const lower = signed(11n);
      const url = new URL(input instanceof Request ? input.url : input.toString());
      return new Response(url.pathname.endsWith("/inventory.json") ? lower.payload : lower.envelope);
    }) as typeof fetch)).rejects.toThrow(/rolled back/);
  });

  it("rejects mutable, redirected-origin and unpinned catalog URLs before fetching", async () => {
    const base = { payloadUrl: "https://catalog.example/latest/inventory.json", envelopeUrl: "https://catalog.example/latest/signature.json",
      allowedOrigins: ["https://catalog.example"], trustAnchor: { keyId, spkiDerBase64: spki.toString("base64") }, channel: "stable" as const,
      compatibility: compat, ledgerPath: join(tmpdir(), "unused-ledger.json") };
    await expect(loadSignedPluginInventory(base)).rejects.toThrow(/immutable commit URLs/);
    await expect(loadSignedPluginInventory({ ...base, payloadUrl: "https://other.example/0123456789abcdef0123456789abcdef01234567/inventory.json" })).rejects.toThrow(/immutable commit URLs/);
  });
});
