import { createHash, createPublicKey, verify } from "node:crypto";
import { parseJsonNoDuplicateKeys } from "./canonicalJson.ts";

const DOMAIN = Buffer.from("FOLIO-NOOIR-RESOURCE-CATALOG\0", "ascii");
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_ENVELOPE_BYTES = 1024;
const MAX_PLUGINS = 128;
const MAX_FILES = 64;
const MAX_PLUGIN_BYTES = 4 * 1024 * 1024;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const exactKeys = (value: unknown, required: string[], optional: string[] = []): value is Record<string, unknown> => isRecord(value) &&
  required.every((key) => key in value) && Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
const digestHex = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const token = (value: unknown, max: number, allowPlus = false): value is string => typeof value === "string" && value.length > 0 && value.length <= max &&
  new RegExp(`^[A-Za-z0-9._${allowPlus ? "+" : ""}-]+$`).test(value);

export type PluginInventoryTrustAnchor = { keyId: string; spkiDerBase64: string };
export type PluginInventoryLedger = { sequence: string; keyId: string; signedDigest: string };
export type PluginInventoryCompatibility = { deviceId: string; firmwareId: string };
export type VerifiedPluginProjectionEntry = {
  id: string;
  version: string;
  catalogSha256: string;
  declaredCapabilities: string[];
  installedState: "available";
};
export type VerifiedPluginInventory = {
  sequence: string;
  keyId: string;
  catalogSha256: string;
  signedDigest: string;
  channel: "stable" | "rc";
  entriesByCompatibility: Readonly<Record<string, readonly VerifiedPluginProjectionEntry[]>>;
};

function bytesOf(input: Uint8Array, label: string, max: number): Buffer {
  const bytes = Buffer.from(input);
  if (!bytes.length || bytes.length > max) throw new Error(`${label} exceeds its accepted size bound.`);
  return bytes;
}

function validateInventory(raw: Buffer, channel: "stable" | "rc", anchor: PluginInventoryTrustAnchor, payloadDigest: string,
  compatibility: Readonly<Record<string, PluginInventoryCompatibility>>): VerifiedPluginInventory["entriesByCompatibility"] {
  if (raw.some((byte) => byte > 0x7e || byte === 0x5c)) throw new Error("Signed Plugin Hub inventory must use the firmware's unescaped ASCII wire format.");
  const payload: unknown = parseJsonNoDuplicateKeys(raw.toString("ascii"));
  if (!exactKeys(payload, ["schema", "channel", "plugins"]) || payload.schema !== "nooir.plugin.inventory.v1" || payload.channel !== channel ||
      !Array.isArray(payload.plugins) || payload.plugins.length > MAX_PLUGINS) throw new Error("Signed Plugin Hub inventory schema or channel is invalid.");
  const ids = new Set<string>();
  const result: Record<string, VerifiedPluginProjectionEntry[]> = {};
  for (const [deviceKey, mapping] of Object.entries(compatibility)) {
    if (!/^[A-Za-z0-9._:-]{1,32}$/.test(deviceKey) || !token(mapping.deviceId, 31, true) || !token(mapping.firmwareId, 31, true)) {
      throw new Error("Plugin compatibility mapping is invalid.");
    }
    result[deviceKey] = [];
  }
  for (const rawPlugin of payload.plugins) {
    if (!exactKeys(rawPlugin, ["id", "version", "source", "devices", "firmware", "files"], ["capabilities"]) ||
        !token(rawPlugin.id, 24) || !/^[a-z0-9][a-z0-9._-]{0,23}$/.test(rawPlugin.id) || ids.has(rawPlugin.id) ||
        !token(rawPlugin.version, 31, true) || !["nooir", "crosspoint"].includes(String(rawPlugin.source)) ||
        !Array.isArray(rawPlugin.devices) || !rawPlugin.devices.length || rawPlugin.devices.length > 128 ||
        !Array.isArray(rawPlugin.firmware) || !rawPlugin.firmware.length || rawPlugin.firmware.length > 128 ||
        [...rawPlugin.devices, ...rawPlugin.firmware].some((item) => !token(item, 31, true)) ||
        new Set(rawPlugin.devices).size !== rawPlugin.devices.length || new Set(rawPlugin.firmware).size !== rawPlugin.firmware.length ||
        !Array.isArray(rawPlugin.files) || rawPlugin.files.length < 1 || rawPlugin.files.length > MAX_FILES) {
      throw new Error("Signed Plugin Hub inventory contains an invalid or duplicate plugin record.");
    }
    ids.add(rawPlugin.id);
    let packageBytes = 0;
    const filenames = new Set<string>();
    for (const file of rawPlugin.files) {
      if (!exactKeys(file, ["name", "path", "bytes", "sha256"]) || !token(file.name, 127) || file.name.endsWith(".") ||
          !tokenPath(file.path) || !Number.isSafeInteger(file.bytes) || Number(file.bytes) < 1 || Number(file.bytes) > MAX_PLUGIN_BYTES ||
          typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(file.sha256) || filenames.has(file.name.toLowerCase())) {
        throw new Error("Signed Plugin Hub inventory contains an invalid package file record.");
      }
      filenames.add(file.name.toLowerCase());
      packageBytes += Number(file.bytes);
      if (packageBytes > MAX_PLUGIN_BYTES) throw new Error("Signed Plugin Hub package exceeds the firmware size limit.");
    }
    const capabilities = rawPlugin.capabilities ?? [];
    if (!Array.isArray(capabilities) || capabilities.length > 32 ||
        capabilities.some((value) => value !== "ReaderMetadataRead" && value !== "ReaderProgressEventsV1") ||
        new Set(capabilities).size !== capabilities.length) throw new Error("Signed Plugin Hub capability declarations are invalid.");
    for (const [deviceKey, mapping] of Object.entries(compatibility)) {
      if (rawPlugin.devices.includes(mapping.deviceId) && rawPlugin.firmware.includes(mapping.firmwareId)) {
        result[deviceKey]!.push({ id: rawPlugin.id, version: rawPlugin.version, catalogSha256: payloadDigest,
          declaredCapabilities: [...capabilities], installedState: "available" });
      }
    }
  }
  return result;
}

function tokenPath(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length < 192 && /^[A-Za-z0-9._~/-]+$/.test(value) &&
    value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

/** Implements the merged Folio PR #102 SignedPluginInventory/AssetCatalog v1 contract. */
export function verifySignedPluginInventory(input: {
  payloadBytes: Uint8Array;
  envelopeBytes: Uint8Array;
  trustAnchor: PluginInventoryTrustAnchor;
  channel: "stable" | "rc";
  compatibility: Readonly<Record<string, PluginInventoryCompatibility>>;
  previousLedger?: PluginInventoryLedger;
}): VerifiedPluginInventory {
  const payload = bytesOf(input.payloadBytes, "Plugin inventory payload", MAX_PAYLOAD_BYTES);
  const envelopeBytes = bytesOf(input.envelopeBytes, "Plugin inventory signature envelope", MAX_ENVELOPE_BYTES);
  if (!/^[a-f0-9]{64}$/.test(input.trustAnchor.keyId) || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.trustAnchor.spkiDerBase64)) {
    throw new Error("Plugin Hub trust anchor format is invalid.");
  }
  const spki = Buffer.from(input.trustAnchor.spkiDerBase64, "base64");
  if (!spki.length || spki.length > 160 || spki.toString("base64") !== input.trustAnchor.spkiDerBase64 || digestHex(spki) !== input.trustAnchor.keyId) {
    throw new Error("Plugin Hub trust key ID does not match the exact SPKI DER trust anchor.");
  }
  const envelope: unknown = parseJsonNoDuplicateKeys(envelopeBytes.toString("utf8"));
  if (!exactKeys(envelope, ["schema", "sequence", "keyId", "catalogSha256", "signatureDerBase64", "activation"]) ||
      envelope.schema !== "nooir.plugin.inventory.signature.v1" || typeof envelope.sequence !== "string" || !/^[1-9][0-9]{0,19}$/.test(envelope.sequence) ||
      BigInt(envelope.sequence) > 0xffffffffffffffffn || envelope.keyId !== input.trustAnchor.keyId ||
      typeof envelope.catalogSha256 !== "string" || !/^[a-f0-9]{64}$/.test(envelope.catalogSha256) ||
      typeof envelope.signatureDerBase64 !== "string" || envelope.activation !== "disabled-until-owner-approved") {
    throw new Error("Plugin Hub signature envelope is invalid or not owner-gated.");
  }
  const catalogSha256 = digestHex(payload);
  if (catalogSha256 !== envelope.catalogSha256) throw new Error("Plugin Hub payload does not match the signed catalog digest.");
  const sequence = BigInt(envelope.sequence);
  const signature = Buffer.from(envelope.signatureDerBase64, "base64");
  if (!signature.length || signature.length > 80 || signature.toString("base64") !== envelope.signatureDerBase64) {
    throw new Error("Plugin Hub signature is not valid bounded DER base64.");
  }
  let publicKey;
  try { publicKey = createPublicKey({ key: spki, format: "der", type: "spki" }); }
  catch { throw new Error("Plugin Hub SPKI trust anchor could not be parsed."); }
  if (publicKey.asymmetricKeyType !== "ec" || publicKey.asymmetricKeyDetails?.namedCurve !== "prime256v1") {
    throw new Error("Plugin Hub signing key must be P-256 ECDSA.");
  }
  const sequenceBytes = Buffer.alloc(8);
  sequenceBytes.writeBigUInt64BE(sequence);
  const signedMessage = Buffer.concat([DOMAIN, Buffer.from([1]), sequenceBytes, Buffer.from(input.trustAnchor.keyId, "ascii"), payload]);
  if (!verify("sha256", signedMessage, publicKey, signature)) throw new Error("Plugin Hub inventory signature did not verify.");
  const signedDigest = digestHex(signedMessage);
  const previous = input.previousLedger;
  if (previous) {
    if (!/^[1-9][0-9]{0,19}$/.test(previous.sequence) || previous.keyId !== input.trustAnchor.keyId || sequence < BigInt(previous.sequence) ||
        sequence === BigInt(previous.sequence) && (previous.keyId !== input.trustAnchor.keyId || previous.signedDigest !== signedDigest)) {
      throw new Error("Plugin Hub trust key changed without an approved rotation, catalog sequence rolled back, or reused a sequence for different signed bytes.");
    }
  }
  const entriesByCompatibility = validateInventory(payload, input.channel, input.trustAnchor, catalogSha256, input.compatibility);
  return { sequence: envelope.sequence, keyId: input.trustAnchor.keyId, catalogSha256, signedDigest, channel: input.channel, entriesByCompatibility };
}
