import { releaseFilenameByDevice, type DeviceId } from "../deviceCatalog";
import { RELEASE_REPOSITORY, TRUSTED_RELEASE_KEYS } from "./trust";

export type FirmwareKind = "ota-app" | "first-install" | "recovery";
export type ReleaseChannel = "stable" | "beta" | "experimental";

export type ReleaseArtifact = {
  deviceId: DeviceId;
  filename: string;
  kind: FirmwareKind;
  sha256: string;
  size: number;
  version: string;
  channel: ReleaseChannel;
};

export type ReleaseManifestPayload = {
  schemaVersion: 1;
  repository: string;
  tag: string;
  channel: ReleaseChannel;
  createdAt: string;
  artifacts: ReleaseArtifact[];
};

export type SignedReleaseManifest = {
  keyId: string;
  payload: ReleaseManifestPayload;
  signature: string;
};

export type VerifiedReleaseManifest = {
  keyId: string;
  payload: ReleaseManifestPayload;
  verified: true;
};

export type ManifestVerificationOptions = {
  repository?: string;
  tag?: string;
  trustedKeys?: Readonly<Record<string, string>>;
  cryptoProvider?: Crypto;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Manifest contains a non-finite number.");
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("Manifest contains an unsupported value.");
  return encoded;
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    throw new Error("Manifest signature is not valid base64.");
  }
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function fromHex(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new Error("Manifest contains an invalid SHA-256 digest.");
  const pairs = value.match(/.{2}/g)!;
  const bytes = new Uint8Array(new ArrayBuffer(pairs.length));
  pairs.forEach((pair, index) => { bytes[index] = Number.parseInt(pair, 16); });
  return bytes;
}

function validatePayload(value: unknown, expectedRepository: string, expectedTag?: string): ReleaseManifestPayload {
  if (!isRecord(value)) throw new Error("Manifest payload is missing.");
  if (value.schemaVersion !== 1) throw new Error("Unsupported release manifest version.");
  if (value.repository !== expectedRepository) throw new Error("Manifest repository does not match the official Folio Nooir repository.");
  if (typeof value.tag !== "string" || !value.tag || (expectedTag && value.tag !== expectedTag)) {
    throw new Error("Manifest tag does not match the selected GitHub release.");
  }
  if (!["stable", "beta", "experimental"].includes(String(value.channel))) throw new Error("Manifest channel is invalid.");
  if (typeof value.createdAt !== "string" || Number.isNaN(Date.parse(value.createdAt))) throw new Error("Manifest creation date is invalid.");
  if (!Array.isArray(value.artifacts) || value.artifacts.length > 100) throw new Error("Manifest artifact list is invalid.");

  const seen = new Set<string>();
  const artifacts = value.artifacts.map((entry): ReleaseArtifact => {
    if (!isRecord(entry)) throw new Error("Manifest contains an invalid artifact entry.");
    const deviceId = entry.deviceId;
    if (!(deviceId === "x3" || deviceId === "x4" || deviceId === "x4pro" || deviceId === "x4classic" || deviceId === "picco")) {
      throw new Error("Manifest contains an unsupported device identifier.");
    }
    const filename = entry.filename;
    if (filename !== releaseFilenameByDevice[deviceId]) throw new Error(`Unexpected firmware filename for ${deviceId}.`);
    const kind = entry.kind;
    if (!(kind === "ota-app" || kind === "first-install" || kind === "recovery")) throw new Error("Manifest firmware kind is invalid.");
    if (typeof entry.sha256 !== "string") throw new Error("Manifest artifact digest is missing.");
    fromHex(entry.sha256);
    if (!Number.isSafeInteger(entry.size) || Number(entry.size) <= 0 || Number(entry.size) > 64 * 1024 * 1024) {
      throw new Error("Manifest artifact size is outside the supported range.");
    }
    if (typeof entry.version !== "string" || !entry.version) throw new Error("Manifest artifact version is missing.");
    if (entry.channel !== value.channel) throw new Error("Artifact and manifest channels disagree.");
    const identity = `${deviceId}:${filename}`;
    if (seen.has(identity)) throw new Error("Manifest repeats a device artifact.");
    seen.add(identity);
    return { deviceId, filename, kind, sha256: entry.sha256.toLowerCase(), size: Number(entry.size), version: entry.version, channel: entry.channel as ReleaseChannel };
  });

  return {
    schemaVersion: 1,
    repository: expectedRepository,
    tag: value.tag,
    channel: value.channel as ReleaseChannel,
    createdAt: value.createdAt,
    artifacts,
  };
}

export async function verifySignedManifest(
  raw: string,
  options: ManifestVerificationOptions = {},
): Promise<VerifiedReleaseManifest> {
  let envelope: unknown;
  try { envelope = JSON.parse(raw); } catch { throw new Error("Release manifest is not valid JSON."); }
  if (!isRecord(envelope) || typeof envelope.keyId !== "string" || typeof envelope.signature !== "string") {
    throw new Error("Release manifest has no signature envelope.");
  }
  const keys = options.trustedKeys ?? TRUSTED_RELEASE_KEYS;
  const encodedKey = keys[envelope.keyId];
  if (!encodedKey) throw new Error(`Release signing key '${envelope.keyId}' is not trusted by this website.`);
  const provider = options.cryptoProvider ?? globalThis.crypto;
  if (!provider?.subtle) throw new Error("This browser cannot verify release signatures.");
  const publicKey = fromBase64(encodedKey);
  if (publicKey.length !== 32) throw new Error("Pinned release public key has an invalid length.");
  const signature = fromBase64(envelope.signature);
  if (signature.length !== 64) throw new Error("Release signature has an invalid length.");
  const payload = validatePayload(envelope.payload, options.repository ?? RELEASE_REPOSITORY, options.tag);
  let importedKey: CryptoKey;
  try {
    importedKey = await provider.subtle.importKey("raw", publicKey.buffer, { name: "Ed25519" }, false, ["verify"]);
  } catch {
    throw new Error("This browser cannot import the configured Ed25519 release key.");
  }
  const message = new TextEncoder().encode(canonical(envelope.payload));
  const valid = await provider.subtle.verify("Ed25519", importedKey, signature.buffer as ArrayBuffer, message.buffer as ArrayBuffer);
  if (!valid) throw new Error("Release manifest signature does not verify.");
  return { keyId: envelope.keyId, payload, verified: true };
}

export async function sha256Hex(bytes: Uint8Array, cryptoProvider: Crypto = globalThis.crypto): Promise<string> {
  const copy = new Uint8Array(bytes.length); copy.set(bytes);
  const digest = await cryptoProvider.subtle.digest("SHA-256", copy.buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyArtifactBytes(artifact: ReleaseArtifact, bytes: Uint8Array, cryptoProvider: Crypto = globalThis.crypto): Promise<void> {
  if (bytes.byteLength !== artifact.size) throw new Error("Downloaded firmware size does not match its signed manifest.");
  const actual = await sha256Hex(bytes, cryptoProvider);
  if (actual !== artifact.sha256) throw new Error("Downloaded firmware checksum does not match its signed manifest.");
}

export function canonicalManifestPayload(value: unknown): string {
  return canonical(value);
}

export function decodeDigest(hex: string): Uint8Array {
  return fromHex(hex);
}
