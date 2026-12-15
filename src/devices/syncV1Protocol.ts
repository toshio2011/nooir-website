/** Wire checks for the proposed authenticated Folio Sync v1 endpoint. */
import { canonicalJson } from "./canonicalJson.ts";

export const SYNC_V1_SCHEMA = "nooir-sync/1" as const;
export const SYNC_V1_MAX_CHANGES = 16;
export const SYNC_V1_MAX_CHANGE_BYTES = 32 * 1024;
export const SYNC_V1_MAX_BATCH_BYTES = 256 * 1024;
const uint64Max = 18_446_744_073_709_551_615n;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const id128 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
const sha256 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const uint64 = (value: unknown): value is string => typeof value === "string" && /^(0|[1-9]\d{0,19})$/.test(value) && BigInt(value) <= uint64Max;
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const entities = new Set(["reading.position", "reading.stats", "annotation", "folder.membership"]);
const operations = new Set(["upsert", "tombstone", "append"]);

export type SyncV1Change = {
  operationId: string;
  entityType: "reading.position" | "reading.stats" | "annotation" | "folder.membership";
  entityId: string;
  operation: "upsert" | "tombstone" | "append";
  baseRevision: string | null;
  payloadSha256: string;
  payload: Record<string, unknown>;
};
export type SyncV1Request = {
  schema: typeof SYNC_V1_SCHEMA;
  deviceId: string;
  requestId: string;
  sinceCursor: string | null;
  changes: SyncV1Change[];
};
export type SyncV1Result =
  | { operationId: string; status: "applied" | "replayed" }
  | { operationId: string; status: "conflict"; remoteRevision: string; remotePayload: Record<string, unknown> }
  | { operationId: string; status: "rejected"; errorCode: string };
export type SyncV1Response = {
  requestId: string;
  requestDigest: string;
  serverRevision: string;
  results: SyncV1Result[];
  nextCursor: string | null;
  snapshot: Record<string, unknown>;
};

function sortedKeys(value: Record<string, unknown>): string { return Object.keys(value).sort().join(","); }
function exactKeys(value: Record<string, unknown>, keys: string[]): boolean { return sortedKeys(value) === [...keys].sort().join(","); }

export function parseSyncV1Request(value: unknown): SyncV1Request {
  if (!isRecord(value) || !exactKeys(value, ["schema", "deviceId", "requestId", "sinceCursor", "changes"]) || value.schema !== SYNC_V1_SCHEMA ||
      !text(value.deviceId, 128) || !id128(value.requestId) || !(value.sinceCursor === null || uint64(value.sinceCursor)) ||
      !Array.isArray(value.changes) || value.changes.length < 1 || value.changes.length > SYNC_V1_MAX_CHANGES) {
    throw new Error("Sync v1 request has invalid identity, cursor, schema or operation count.");
  }
  const seen = new Set<string>();
  const changes = value.changes.map((raw): SyncV1Change => {
    if (!isRecord(raw) || !exactKeys(raw, ["operationId", "entityType", "entityId", "operation", "baseRevision", "payloadSha256", "payload"]) ||
        !id128(raw.operationId) || seen.has(raw.operationId) || !entities.has(String(raw.entityType)) || !text(raw.entityId, 256) ||
        !operations.has(String(raw.operation)) || !(raw.baseRevision === null || uint64(raw.baseRevision)) || !sha256(raw.payloadSha256) ||
        !isRecord(raw.payload) || encoder.encode(canonicalJson(raw.payload)).byteLength > SYNC_V1_MAX_CHANGE_BYTES ||
        (raw.operation === "append" && raw.entityType !== "reading.stats")) {
      throw new Error("Sync v1 change has an unsupported entity, mutation, identifier or bounded payload.");
    }
    seen.add(raw.operationId);
    return raw as unknown as SyncV1Change;
  });
  const checked = { schema: SYNC_V1_SCHEMA, deviceId: value.deviceId, requestId: value.requestId, sinceCursor: value.sinceCursor, changes };
  if (encoder.encode(canonicalJson(checked)).byteLength > SYNC_V1_MAX_BATCH_BYTES) throw new Error("Sync v1 request exceeds the 256 KiB batch limit.");
  return checked;
}

const encoder = new TextEncoder();
async function sha256Hex(bytes: Uint8Array, cryptoProvider: Crypto): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength); copy.set(bytes);
  const digest = new Uint8Array(await cryptoProvider.subtle.digest("SHA-256", copy.buffer));
  return [...digest].map((part) => part.toString(16).padStart(2, "0")).join("");
}

export async function verifySyncV1Request(value: unknown, cryptoProvider: Crypto = globalThis.crypto): Promise<SyncV1Request> {
  const request = parseSyncV1Request(value);
  for (const change of request.changes) {
    const payloadBytes = encoder.encode(canonicalJson(change.payload));
    if (await sha256Hex(payloadBytes, cryptoProvider) !== change.payloadSha256) throw new Error(`Sync v1 payload digest failed for operation ${change.operationId}.`);
  }
  return request;
}

export async function parseSyncV1Response(value: unknown, request: SyncV1Request, cryptoProvider: Crypto = globalThis.crypto): Promise<SyncV1Response> {
  const requestDigest = await sha256Hex(encoder.encode(canonicalJson(request)), cryptoProvider);
  if (!isRecord(value) || !exactKeys(value, ["requestId", "requestDigest", "serverRevision", "results", "nextCursor", "snapshot"]) ||
      value.requestId !== request.requestId || value.requestDigest !== requestDigest || !uint64(value.serverRevision) ||
      !(value.nextCursor === null || uint64(value.nextCursor)) || !isRecord(value.snapshot) || !Array.isArray(value.results) ||
      encoder.encode(canonicalJson(value)).byteLength > SYNC_V1_MAX_BATCH_BYTES || value.results.length !== request.changes.length) {
    throw new Error("Sync v1 response does not match the bounded request envelope.");
  }
  if (request.sinceCursor !== null && value.nextCursor !== null && BigInt(value.nextCursor) < BigInt(request.sinceCursor)) {
    throw new Error("Sync v1 response cursor moved backwards.");
  }
  const submitted = new Set(request.changes.map((change) => change.operationId));
  const seen = new Set<string>();
  const results = value.results.map((raw): SyncV1Result => {
    if (!isRecord(raw) || !id128(raw.operationId) || !submitted.has(raw.operationId) || seen.has(raw.operationId)) throw new Error("Sync v1 result repeats or references an unknown operation.");
    seen.add(raw.operationId);
    if ((raw.status === "applied" || raw.status === "replayed") && exactKeys(raw, ["operationId", "status"])) return raw as SyncV1Result;
    if (raw.status === "conflict" && exactKeys(raw, ["operationId", "status", "remoteRevision", "remotePayload"]) && uint64(raw.remoteRevision) && isRecord(raw.remotePayload)) return raw as SyncV1Result;
    if (raw.status === "rejected" && exactKeys(raw, ["operationId", "status", "errorCode"]) && text(raw.errorCode, 64)) return raw as SyncV1Result;
    throw new Error("Sync v1 result has an invalid status or result payload.");
  });
  return { requestId: value.requestId as string, requestDigest: value.requestDigest as string, serverRevision: value.serverRevision,
    results, nextCursor: value.nextCursor as string | null, snapshot: value.snapshot };
}
