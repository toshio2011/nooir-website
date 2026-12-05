import { canonicalManifestPayload, decodeDigest, sha256Hex } from "./manifest";
import type { DeviceId } from "../deviceCatalog";
import { identifyLayout, referenceLayouts, verifySelectedDevice, type LayoutId, type Partition } from "./partition";

export const BACKUP_CONTAINER_MIME = "application/vnd.nooir.local-backup";
export const BACKUP_CHUNK_BYTES = 256 * 1024;
export const BACKUP_MAX_BYTES = 256 * 1024 * 1024;
export const BACKUP_MAX_MANIFEST_BYTES = 512 * 1024;
export const BACKUP_MAX_SEGMENTS = 64;
export const BACKUP_MAX_CHUNKS = 4096;

const MAGIC = new Uint8Array([0x4e, 0x4f, 0x4f, 0x49, 0x52, 0x42, 0x4b, 0x31]); // NOOIRBK1
const HEADER_BYTES = 8 + 4 + 32;
const BACKUP_MAX_PAYLOAD_BYTES = BACKUP_MAX_BYTES - HEADER_BYTES - BACKUP_MAX_MANIFEST_BYTES;
const HEX_SHA256 = /^[a-f0-9]{64}$/i;
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,63}$/;
const DEVICE_IDS = ["x3", "x4", "x4pro", "x4classic", "picco"] as const;
const LAYOUT_IDS = ["x3-crosspoint", "x4-crosspoint", "x4pro-stock", "picco-stock", "unknown"] as const;

export type BackupKind = "firmware-full" | "firmware-partition" | "personal-data" | "settings" | "sd-files" | "sd-image";
export type BackupIdentitySource = "unknown" | "user-selected" | "read-only-diagnostic";

export type BackupDeviceIdentity = {
  modelId: DeviceId | "unknown";
  identitySource: BackupIdentitySource;
  chipName: string | null;
  selectedModelMatchesLayout: boolean;
  boardRevision: string | null;
  firmwareIdentity: string | null;
  flashSizeBytes: number | null;
  layoutId: LayoutId;
  partitionTableSha256: string | null;
  partitions: Partition[];
};

export type BackupRange = { flashOffset: number; partitionLabel?: string };

export type BackupSegmentSource = {
  id: string;
  name: string;
  contentType: string;
  byteLength: number;
  range?: BackupRange;
  chunks: AsyncIterable<Uint8Array>;
};

/** Deliberately read-only boundary. The live device adapter is not connected to the website UI. */
export type ReadOnlyFlashReader = {
  readRange(flashOffset: number, length: number, signal?: AbortSignal): Promise<Uint8Array>;
};

export type BackupCaptureInput = {
  kind: BackupKind;
  createdAt?: string;
  toolVersion: string;
  device: BackupDeviceIdentity;
  segments: BackupSegmentSource[];
  /** True when this capture passed through encrypted, expiring browser temporary storage. */
  temporaryStorageUsed?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: { segmentId: string; completedBytes: number; totalBytes: number }) => void;
};

export type BackupChunkDescriptor = {
  segmentId: string;
  segmentOffset: number;
  length: number;
  sha256: string;
};

export type BackupSegmentDescriptor = {
  id: string;
  name: string;
  contentType: string;
  byteLength: number;
  range: BackupRange | null;
};

export type BackupManifest = {
  format: "nooir-local-backup";
  formatVersion: 1;
  createdAt: string;
  toolVersion: string;
  kind: BackupKind;
  device: BackupDeviceIdentity;
  integrity: { algorithm: "SHA-256"; scope: "manifest-and-each-payload-chunk"; authenticity: "none"; restorable: false };
  privacy: { browserStorageWritten: boolean; networkUpload: false; mayContainCredentials: true; reviewBeforeSharing: true };
  segments: BackupSegmentDescriptor[];
  chunks: BackupChunkDescriptor[];
  payloadBytes: number;
};

export type InspectedBackup = {
  manifest: BackupManifest;
  containerBytes: number;
  payloadBytesVerified: number;
  verifiedChunks: number;
  integrityVerified: true;
  authenticityVerified: false;
  restorable: false;
};

export type BackupInspectionOptions = {
  signal?: AbortSignal;
  onProgress?: (progress: { completedBytes: number; totalBytes: number; verifiedChunks: number; totalChunks: number }) => void;
};

export type BackupIdentityComparison = { identityMatch: "yes" | "no" | "unknown"; reasons: string[]; restorable: false };

/** Metadata comparison only; a match never authorizes restoration. */
export function compareBackupIdentityForInspection(saved: BackupDeviceIdentity, target: BackupDeviceIdentity): BackupIdentityComparison {
  const reasons: string[] = [];
  let uncertain = false;
  const compare = (label: string, a: string | number | null, b: string | number | null) => {
    if (a === null || b === null) {
      uncertain = true;
      reasons.push(`${label} is unknown on the saved backup or current device.`);
    } else if (a !== b) reasons.push(`${label} differs.`);
  };
  if (saved.identitySource !== "read-only-diagnostic" || target.identitySource !== "read-only-diagnostic") {
    uncertain = true;
    reasons.push("Device identity is not based on matching read-only diagnostics.");
  }
  if (saved.modelId === "unknown" || target.modelId === "unknown") {
    uncertain = true;
    reasons.push("Device model is unknown.");
  } else compare("Device model", saved.modelId, target.modelId);
  compare("Board revision", saved.boardRevision, target.boardRevision);
  compare("Firmware identity", saved.firmwareIdentity, target.firmwareIdentity);
  compare("Flash size", saved.flashSizeBytes, target.flashSizeBytes);
  compare("Partition layout", saved.layoutId === "unknown" ? null : saved.layoutId, target.layoutId === "unknown" ? null : target.layoutId);
  compare("Partition table hash", saved.partitionTableSha256, target.partitionTableSha256);
  return { identityMatch: reasons.length === 0 ? "yes" : reasons.some((reason) => reason.endsWith("differs.")) ? "no" : uncertain ? "unknown" : "no", reasons, restorable: false };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown, min = 0): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min;
}

function failIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new Error("Backup capture canceled; no complete backup container was produced.");
}

function validateDevice(device: BackupDeviceIdentity): void {
  if (!(device.modelId === "unknown" || DEVICE_IDS.includes(device.modelId))) throw new Error("Backup device model is invalid.");
  if (!(device.identitySource === "unknown" || device.identitySource === "user-selected" || device.identitySource === "read-only-diagnostic")) {
    throw new Error("Backup identity source is invalid.");
  }
  if (device.chipName !== null && (device.chipName.length > 64 || /[\u0000-\u001f]/.test(device.chipName))) throw new Error("Backup chip name is invalid.");
  if (typeof device.selectedModelMatchesLayout !== "boolean") throw new Error("Backup selected-model diagnostic is invalid.");
  if (device.boardRevision !== null && (device.boardRevision.length > 64 || !/^[a-zA-Z0-9._-]+$/.test(device.boardRevision))) {
    throw new Error("Backup board revision is invalid.");
  }
  if (device.firmwareIdentity !== null && (device.firmwareIdentity.length > 128 || /[\u0000-\u001f]/.test(device.firmwareIdentity))) {
    throw new Error("Backup firmware identity is invalid.");
  }
  if (device.flashSizeBytes !== null && !isInteger(device.flashSizeBytes, 1)) throw new Error("Backup flash size is invalid.");
  if (!LAYOUT_IDS.includes(device.layoutId)) throw new Error("Backup partition layout is invalid.");
  if (device.partitionTableSha256 !== null && !HEX_SHA256.test(device.partitionTableSha256)) throw new Error("Backup partition table hash is invalid.");
  if (!Array.isArray(device.partitions) || device.partitions.length > 96) throw new Error("Backup partition metadata is invalid.");
  const sorted = [...device.partitions].sort((a, b) => a.offset - b.offset);
  for (let i = 0; i < sorted.length; i += 1) {
    const part = sorted[i]!;
    if (!isInteger(part.offset) || !isInteger(part.size, 1) || !isInteger(part.type) || !isInteger(part.subtype) || !isInteger(part.flags) ||
      typeof part.label !== "string" || part.label.length > 16 || /[\u0000-\u001f]/.test(part.label)) {
      throw new Error("Backup partition metadata contains an invalid entry.");
    }
    const partEnd = part.offset + part.size;
    if (!Number.isSafeInteger(partEnd) || (device.flashSizeBytes !== null && partEnd > device.flashSizeBytes)) throw new Error("Backup partition metadata exceeds detected flash bounds.");
    if (i > 0 && sorted[i - 1]!.offset + sorted[i - 1]!.size > part.offset) throw new Error("Backup partition metadata contains overlapping ranges.");
  }
}

function validateCaptureScope(kind: BackupKind, device: BackupDeviceIdentity, segments: BackupSegmentDescriptor[]): void {
  validateDevice(device);
  if (!(kind === "firmware-full" || kind === "firmware-partition" || kind === "personal-data" || kind === "settings" || kind === "sd-files" || kind === "sd-image")) {
    throw new Error("Backup kind is unsupported.");
  }
  if (segments.length === 0 || segments.length > BACKUP_MAX_SEGMENTS) throw new Error("Backup must contain a bounded non-empty segment list.");
  const ids = new Set<string>();
  for (const segment of segments) {
    if (!ID.test(segment.id) || ids.has(segment.id)) throw new Error("Backup segment identifiers must be unique and valid.");
    ids.add(segment.id);
    if (!segment.name || segment.name.length > 255 || /[\u0000-\u001f]/.test(segment.name)) throw new Error("Backup segment name is invalid.");
    if (!segment.contentType || segment.contentType.length > 128 || /[\u0000-\u001f]/.test(segment.contentType)) throw new Error("Backup segment content type is invalid.");
    if (!isInteger(segment.byteLength)) throw new Error("Backup segment length is invalid.");
  }

  const firmwareKind = kind === "firmware-full" || kind === "firmware-partition";
  if (!firmwareKind) {
    if (segments.some((segment) => segment.range !== null)) throw new Error("Personal data, settings and SD backups must remain separate from raw flash ranges.");
    return;
  }
  if (device.flashSizeBytes === null || device.flashSizeBytes <= 0 || device.partitionTableSha256 === null || device.partitions.length === 0) {
    throw new Error("Firmware backups require a detected flash size, partition table hash and captured partition metadata.");
  }
  for (const segment of segments) {
    const range = segment.range;
    if (!range || !isInteger(range.flashOffset) || !segment.byteLength) throw new Error("Firmware backup segment is missing its exact flash range.");
    const rangeEnd = range.flashOffset + segment.byteLength;
    if (!Number.isSafeInteger(rangeEnd) || rangeEnd > device.flashSizeBytes) throw new Error("Firmware backup range exceeds detected flash bounds.");
    if (kind === "firmware-partition") {
      if (!range.partitionLabel) throw new Error("Partition backup segment must name its exact partition.");
      const part = device.partitions.find((entry) => entry.label === range.partitionLabel);
      if (!part || part.offset !== range.flashOffset || part.size !== segment.byteLength) {
        throw new Error("Partition backup range does not match the captured partition table exactly.");
      }
    }
  }
  if (kind === "firmware-partition") {
    if (device.modelId === "unknown" || device.identitySource !== "read-only-diagnostic" || device.layoutId === "unknown" ||
      !device.chipName || !device.selectedModelMatchesLayout || identifyLayout(device.partitions) !== device.layoutId ||
      !referenceLayouts.some((profile) => profile.id === device.layoutId && profile.compatibleDevices.includes(device.modelId as DeviceId)) ||
      !verifySelectedDevice({ chipName: device.chipName, layout: device.layoutId }, device.modelId)) {
      throw new Error("Partition backup requires a read-only diagnostic that exactly matches the selected device profile.");
    }
  }
  const sortedRanges = segments.map((segment) => ({ start: segment.range!.flashOffset, end: segment.range!.flashOffset + segment.byteLength })).sort((a, b) => a.start - b.start);
  for (let i = 1; i < sortedRanges.length; i += 1) {
    if (sortedRanges[i - 1]!.end > sortedRanges[i]!.start) throw new Error("Firmware backup ranges overlap.");
  }
  if (kind === "firmware-full" && (segments.length !== 1 || segments[0]!.range!.flashOffset !== 0 || segments[0]!.byteLength !== device.flashSizeBytes)) {
    throw new Error("A full flash backup must cover exactly the detected flash range.");
  }
}

/** Reuse the container's exact range and profile checks before creating a resumable read journal. */
export function validateFirmwareBackupRange(
  kind: "firmware-full" | "firmware-partition",
  device: BackupDeviceIdentity,
  range: BackupRange,
  byteLength: number,
): void {
  validateCaptureScope(kind, device, [{
    id: "resume-range", name: "resumable firmware range", contentType: "application/octet-stream", byteLength, range,
  }]);
}

function preflightPayload(segments: BackupSegmentDescriptor[]): void {
  let total = 0;
  let chunkCount = 0;
  for (const segment of segments) {
    total += segment.byteLength;
    chunkCount += Math.ceil(segment.byteLength / BACKUP_CHUNK_BYTES);
    if (!Number.isSafeInteger(total) || total > BACKUP_MAX_PAYLOAD_BYTES) throw new Error("Backup exceeds the supported local size limit before capture begins.");
    if (chunkCount > BACKUP_MAX_CHUNKS) throw new Error("Backup exceeds the supported chunk count before capture begins.");
  }
  if (total === 0) throw new Error("Backup contains no payload bytes.");
}

function manifestFromUnknown(value: unknown): BackupManifest {
  if (!isRecord(value) || value.format !== "nooir-local-backup" || value.formatVersion !== 1) throw new Error("Unsupported or malformed Nooir backup manifest.");
  if (typeof value.createdAt !== "string" || Number.isNaN(Date.parse(value.createdAt))) throw new Error("Backup creation time is invalid.");
  if (typeof value.toolVersion !== "string" || !value.toolVersion || value.toolVersion.length > 128) throw new Error("Backup tool version is invalid.");
  if (!isRecord(value.integrity) || value.integrity.algorithm !== "SHA-256" || value.integrity.scope !== "manifest-and-each-payload-chunk" || value.integrity.authenticity !== "none" || value.integrity.restorable !== false) {
    throw new Error("Backup integrity declaration is invalid.");
  }
  if (!isRecord(value.privacy) || typeof value.privacy.browserStorageWritten !== "boolean" || value.privacy.networkUpload !== false ||
    value.privacy.mayContainCredentials !== true || value.privacy.reviewBeforeSharing !== true) throw new Error("Backup privacy declaration is invalid.");
  if (!isRecord(value.device) || !Array.isArray(value.segments) || !Array.isArray(value.chunks) || !isInteger(value.payloadBytes)) throw new Error("Backup manifest fields are incomplete.");
  const kind = value.kind;
  if (!(kind === "firmware-full" || kind === "firmware-partition" || kind === "personal-data" || kind === "settings" || kind === "sd-files" || kind === "sd-image")) {
    throw new Error("Backup kind is unsupported.");
  }
  const device = value.device as unknown as BackupDeviceIdentity;
  const segments = value.segments as unknown as BackupSegmentDescriptor[];
  if (segments.some((segment) => !isRecord(segment))) throw new Error("Backup segment metadata is malformed.");
  validateCaptureScope(kind, device, segments);
  if (segments.some((segment) => !isInteger(segment.byteLength))) throw new Error("Backup segment length is invalid.");
  if (value.chunks.length > BACKUP_MAX_CHUNKS) throw new Error("Backup contains too many chunks.");

  const byId = new Map(segments.map((segment) => [segment.id, segment]));
  if (byId.size !== segments.length) throw new Error("Backup repeats a segment identifier.");
  const offsets = new Map<string, number>(segments.map((segment) => [segment.id, 0]));
  let payloadBytes = 0;
  const chunks: BackupChunkDescriptor[] = value.chunks.map((unknownChunk) => {
    if (!isRecord(unknownChunk)) throw new Error("Backup chunk metadata is malformed.");
    const segmentId = unknownChunk.segmentId;
    const segmentOffset = unknownChunk.segmentOffset;
    const length = unknownChunk.length;
    const sha256 = unknownChunk.sha256;
    if (typeof segmentId !== "string" || !byId.has(segmentId) || !isInteger(segmentOffset) || !isInteger(length, 1) || length > BACKUP_CHUNK_BYTES || typeof sha256 !== "string" || !HEX_SHA256.test(sha256)) {
      throw new Error("Backup chunk metadata is invalid.");
    }
    if (offsets.get(segmentId) !== segmentOffset) throw new Error("Backup chunks are missing, reordered or overlapping within a segment.");
    offsets.set(segmentId, segmentOffset + length);
    payloadBytes += length;
    if (payloadBytes > BACKUP_MAX_BYTES) throw new Error("Backup payload exceeds the supported size limit.");
    return { segmentId, segmentOffset, length, sha256: sha256.toLowerCase() };
  });
  for (const segment of segments) if (offsets.get(segment.id) !== segment.byteLength) throw new Error("Backup segment does not have its declared number of bytes.");
  if (payloadBytes !== value.payloadBytes || payloadBytes === 0 || payloadBytes > BACKUP_MAX_PAYLOAD_BYTES) throw new Error("Backup payload length is inconsistent or empty.");
  return {
    format: "nooir-local-backup", formatVersion: 1, createdAt: value.createdAt, toolVersion: value.toolVersion,
    kind, device, integrity: { algorithm: "SHA-256", scope: "manifest-and-each-payload-chunk", authenticity: "none", restorable: false },
    privacy: { browserStorageWritten: value.privacy.browserStorageWritten, networkUpload: false, mayContainCredentials: true, reviewBeforeSharing: true },
    segments, chunks, payloadBytes,
  };
}

/** Build a browser-local integrity container. It does not authenticate, restore or write data to a device. */
export async function createBackupContainer(input: BackupCaptureInput, cryptoProvider: Crypto = globalThis.crypto): Promise<Blob> {
  const createdAt = input.createdAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(createdAt))) throw new Error("Backup creation time is invalid.");
  if (!input.toolVersion || input.toolVersion.length > 128) throw new Error("Backup tool version is invalid.");
  if (!Array.isArray(input.segments) || input.segments.length === 0 || input.segments.length > BACKUP_MAX_SEGMENTS) throw new Error("Backup must contain a bounded non-empty segment list.");

  const descriptors: BackupSegmentDescriptor[] = input.segments.map(({ id, name, contentType, byteLength, range }) => ({
    id, name, contentType, byteLength, range: range ? { ...range } : null,
  }));
  validateDevice(input.device);
  const device: BackupDeviceIdentity = { ...input.device, partitions: input.device.partitions.map((partition) => ({ ...partition })) };
  validateCaptureScope(input.kind, device, descriptors);
  preflightPayload(descriptors);
  const chunkBlobs: Blob[] = [];
  const chunks: BackupChunkDescriptor[] = [];
  let payloadBytes = 0;
  for (const segment of input.segments) {
    let segmentOffset = 0;
    for await (const chunk of segment.chunks) {
      failIfAborted(input.signal);
      if (!(chunk instanceof Uint8Array)) throw new Error("Backup reader returned a non-byte chunk.");
      if (chunk.byteLength === 0) continue;
      if (chunk.byteLength > BACKUP_CHUNK_BYTES) throw new Error("Backup reader exceeded the bounded chunk size.");
      if (segmentOffset + chunk.byteLength > segment.byteLength) throw new Error("Backup reader returned more bytes than the declared segment length.");
      payloadBytes += chunk.byteLength;
      if (payloadBytes > BACKUP_MAX_PAYLOAD_BYTES) throw new Error("Backup exceeds the supported local size limit.");
      if (chunks.length >= BACKUP_MAX_CHUNKS) throw new Error("Backup exceeds the supported chunk count.");
      const owned = chunk.slice();
      const digest = await sha256Hex(owned, cryptoProvider);
      chunkBlobs.push(new Blob([owned.buffer as ArrayBuffer]));
      chunks.push({ segmentId: segment.id, segmentOffset, length: owned.byteLength, sha256: digest });
      segmentOffset += owned.byteLength;
      input.onProgress?.({ segmentId: segment.id, completedBytes: segmentOffset, totalBytes: segment.byteLength });
    }
    if (segmentOffset !== segment.byteLength) throw new Error(`Backup reader ended before segment '${segment.id}' was complete.`);
  }
  failIfAborted(input.signal);
  if (payloadBytes === 0) throw new Error("Backup contains no payload bytes.");

  const manifest: BackupManifest = {
    format: "nooir-local-backup", formatVersion: 1, createdAt, toolVersion: input.toolVersion, kind: input.kind,
    device,
    integrity: { algorithm: "SHA-256", scope: "manifest-and-each-payload-chunk", authenticity: "none", restorable: false },
    privacy: { browserStorageWritten: input.temporaryStorageUsed === true, networkUpload: false, mayContainCredentials: true, reviewBeforeSharing: true },
    segments: descriptors, chunks, payloadBytes,
  };
  const manifestBytes = new TextEncoder().encode(canonicalManifestPayload(manifest));
  if (manifestBytes.byteLength > BACKUP_MAX_MANIFEST_BYTES) throw new Error("Backup manifest exceeds the supported size limit.");
  const digest = decodeDigest(await sha256Hex(manifestBytes, cryptoProvider));
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC, 0);
  new DataView(header.buffer).setUint32(8, manifestBytes.byteLength, true);
  header.set(digest, 12);
  const containerBytes = HEADER_BYTES + manifestBytes.byteLength + payloadBytes;
  if (containerBytes > BACKUP_MAX_BYTES) throw new Error("Backup container exceeds the supported size limit.");
  return new Blob([header.buffer as ArrayBuffer, manifestBytes.buffer as ArrayBuffer, ...chunkBlobs], { type: BACKUP_CONTAINER_MIME });
}

/** Capture bounded exact flash ranges through a mocked or owner-approved read-only reader. */
export async function createFlashBackupContainer(input: {
  kind: "firmware-full" | "firmware-partition";
  createdAt?: string;
  toolVersion: string;
  device: BackupDeviceIdentity;
  partitionLabels?: string[];
  reader: ReadOnlyFlashReader;
  signal?: AbortSignal;
  onProgress?: BackupCaptureInput["onProgress"];
}, cryptoProvider: Crypto = globalThis.crypto): Promise<Blob> {
  if (!input.reader || typeof input.reader.readRange !== "function") throw new Error("A read-only flash reader is required.");
  validateDevice(input.device);
  const parts: Array<{ id: string; name: string; byteLength: number; range: BackupRange }> = [];
  if (input.kind === "firmware-full") {
    const size = input.device.flashSizeBytes;
    if (size === null || !isInteger(size, 1)) throw new Error("Detected flash size is required before reading a full backup.");
    parts.push({ id: "full-flash", name: "Full flash image", byteLength: size, range: { flashOffset: 0 } });
  } else {
    const labels = input.partitionLabels ?? [];
    if (labels.length === 0 || new Set(labels).size !== labels.length) throw new Error("Choose one or more unique partition labels for backup.");
    for (const label of labels) {
      const partition = input.device.partitions.find((item) => item.label === label);
      if (!partition) throw new Error(`Partition '${label}' is not present in the read-only diagnostic.`);
      parts.push({ id: `partition-${label}`, name: `${label} partition`, byteLength: partition.size, range: { flashOffset: partition.offset, partitionLabel: label } });
    }
  }
  const descriptors = parts.map(({ id, name, byteLength, range }) => ({ id, name, contentType: "application/octet-stream", byteLength, range }));
  validateCaptureScope(input.kind, input.device, descriptors);
  preflightPayload(descriptors);

  const segments: BackupSegmentSource[] = parts.map((part) => ({
    ...part,
    contentType: "application/octet-stream",
    chunks: (async function* () {
      for (let segmentOffset = 0; segmentOffset < part.byteLength; segmentOffset += BACKUP_CHUNK_BYTES) {
        failIfAborted(input.signal);
        const length = Math.min(BACKUP_CHUNK_BYTES, part.byteLength - segmentOffset);
        const bytes = await input.reader.readRange(part.range.flashOffset + segmentOffset, length, input.signal);
        if (!(bytes instanceof Uint8Array) || bytes.byteLength !== length) throw new Error(`Read-only flash reader returned an incomplete range for '${part.id}'.`);
        yield bytes;
      }
    })(),
  }));
  return createBackupContainer({
    kind: input.kind, createdAt: input.createdAt, toolVersion: input.toolVersion, device: input.device,
    segments, signal: input.signal, onProgress: input.onProgress,
  }, cryptoProvider);
}

/** Verify manifest and chunk digests without exposing payload bytes or performing restoration. */
export async function inspectBackupContainer(
  container: Blob,
  cryptoProvider: Crypto = globalThis.crypto,
  options: BackupInspectionOptions = {},
): Promise<InspectedBackup> {
  if (options.signal?.aborted) throw new Error("Backup verification canceled.");
  if (container.size < HEADER_BYTES || container.size > BACKUP_MAX_BYTES) throw new Error("Backup container size is outside the supported range.");
  const header = new Uint8Array(await container.slice(0, HEADER_BYTES).arrayBuffer());
  if (!MAGIC.every((byte, index) => header[index] === byte)) throw new Error("File is not a supported Nooir local backup container.");
  const manifestLength = new DataView(header.buffer, header.byteOffset, header.byteLength).getUint32(8, true);
  if (manifestLength === 0 || manifestLength > BACKUP_MAX_MANIFEST_BYTES || HEADER_BYTES + manifestLength > container.size) {
    throw new Error("Backup manifest length is invalid.");
  }
  const manifestBytes = new Uint8Array(await container.slice(HEADER_BYTES, HEADER_BYTES + manifestLength).arrayBuffer());
  const expectedManifestHash = [...header.subarray(12, 44)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  if (await sha256Hex(manifestBytes, cryptoProvider) !== expectedManifestHash) throw new Error("Backup manifest checksum does not match.");
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes)); }
  catch { throw new Error("Backup manifest is not valid UTF-8 JSON."); }
  const manifest = manifestFromUnknown(parsed);
  const expectedSize = HEADER_BYTES + manifestLength + manifest.payloadBytes;
  if (expectedSize !== container.size) throw new Error("Backup container length does not match its manifest.");

  let payloadOffset = HEADER_BYTES + manifestLength;
  let verifiedBytes = 0;
  for (const [index, chunk] of manifest.chunks.entries()) {
    if (options.signal?.aborted) throw new Error("Backup verification canceled.");
    const bytes = new Uint8Array(await container.slice(payloadOffset, payloadOffset + chunk.length).arrayBuffer());
    if (bytes.byteLength !== chunk.length || await sha256Hex(bytes, cryptoProvider) !== chunk.sha256) {
      throw new Error(`Backup chunk checksum failed for segment '${chunk.segmentId}' at offset ${chunk.segmentOffset}.`);
    }
    payloadOffset += chunk.length;
    verifiedBytes += chunk.length;
    options.onProgress?.({ completedBytes: verifiedBytes, totalBytes: manifest.payloadBytes, verifiedChunks: index + 1, totalChunks: manifest.chunks.length });
  }
  if (options.signal?.aborted) throw new Error("Backup verification canceled.");
  return {
    manifest, containerBytes: container.size, payloadBytesVerified: verifiedBytes, verifiedChunks: manifest.chunks.length,
    integrityVerified: true, authenticityVerified: false, restorable: false,
  };
}
