/** Browser wire validation for Folio Nooir Sync/Nearby JSON v1 (PR #80). */
import { canonicalJson, parseJsonNoDuplicateKeys } from "./canonicalJson.ts";

export const SYNC_V1_SCHEMA = "nooir.sync.changes.v1" as const;
export const SYNC_V1_ACK_SCHEMA = "nooir.sync.ack.v1" as const;
export const SYNC_V1_SNAPSHOT_SCHEMA = "nooir.sync.snapshot.v1" as const;
export const SYNC_V1_MAX_CHANGES = 16;
export const SYNC_V1_MAX_PAYLOAD_BYTES = 8 * 1024;
export const SYNC_V1_MAX_BODY_BYTES = 64 * 1024;
export const SYNC_V1_MAX_PAGE_SIZE = 16;
const uint64Max = 18_446_744_073_709_551_615n;
const encoder = new TextEncoder();
const id128 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{32}$/.test(value) && !/^0+$/.test(value);
const sha256 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const uint64 = (value: unknown): value is string => typeof value === "string" && /^(0|[1-9]\d{0,19})$/.test(value) && BigInt(value) <= uint64Max;
const token = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && /^[A-Za-z0-9._:-]+$/.test(value);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const entities = new Set(["progress", "annotation", "folder", "reading_session"]);
const operations = new Set(["upsert", "tombstone", "append"]);

export type SyncV1Change = {
  operationId: string;
  entity: "progress" | "annotation" | "folder" | "reading_session";
  entityId: string;
  mutation: "upsert" | "tombstone" | "append";
  baseRevision: string;
  payloadSha256: string;
  payload: Record<string, unknown>;
};
export type SyncV1Request = {
  schema: typeof SYNC_V1_SCHEMA;
  requestId: string;
  deviceId: string;
  sinceCursor: string;
  changes: SyncV1Change[];
};
export type SyncV1Result = {
  operationId: string;
  status: "applied" | "replayed" | "conflict" | "rejected";
  code?: string;
  entityRevision?: string;
};
export type SyncV1Response = {
  schema: typeof SYNC_V1_ACK_SCHEMA;
  requestId: string;
  requestSha256: string;
  cursor: string;
  results: SyncV1Result[];
};
export type SyncV1SnapshotChange = {
  sequence: string;
  entity: SyncV1Change["entity"];
  mutation: SyncV1Change["mutation"];
  entityId: string;
  entityRevision: string;
  payload: Record<string, unknown>;
  payloadSha256: string;
};
export type SyncV1SnapshotPage = {
  schema: typeof SYNC_V1_SNAPSHOT_SCHEMA;
  fromCursor: string;
  cursor: string;
  hasMore: boolean;
  changes: SyncV1SnapshotChange[];
};

function exactKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).sort().join(",") === [...keys].sort().join(",");
}

function payloadIsV1Json(value: unknown): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isSafeInteger(value);
  if (Array.isArray(value)) return value.every(payloadIsV1Json);
  if (!isRecord(value)) return false;
  return Object.values(value).every(payloadIsV1Json);
}

function checkOperation(entity: string, mutation: string): boolean {
  return entities.has(entity) && operations.has(mutation) &&
    (entity === "reading_session" ? mutation === "append" : mutation !== "append");
}

export function parseSyncV1Request(value: unknown): SyncV1Request {
  if (!isRecord(value) || !exactKeys(value, ["schema", "requestId", "deviceId", "sinceCursor", "changes"]) || value.schema !== SYNC_V1_SCHEMA ||
      !id128(value.requestId) || !token(value.deviceId, 32) || !uint64(value.sinceCursor) || !Array.isArray(value.changes) ||
      value.changes.length < 1 || value.changes.length > SYNC_V1_MAX_CHANGES) {
    throw new Error("Sync v1 request has invalid identity, cursor, schema or operation count.");
  }
  const seen = new Set<string>();
  const changes = value.changes.map((raw): SyncV1Change => {
    if (!isRecord(raw) || !exactKeys(raw, ["operationId", "entity", "mutation", "entityId", "baseRevision", "payloadSha256", "payload"]) ||
        !id128(raw.operationId) || seen.has(raw.operationId) || !token(raw.entityId, 64) ||
        !checkOperation(String(raw.entity), String(raw.mutation)) || !uint64(raw.baseRevision) || !sha256(raw.payloadSha256) ||
        !isRecord(raw.payload) || !payloadIsV1Json(raw.payload) || encoder.encode(canonicalJson(raw.payload)).byteLength > SYNC_V1_MAX_PAYLOAD_BYTES) {
      throw new Error("Sync v1 change has an invalid ID, entity, mutation, revision or bounded payload.");
    }
    seen.add(raw.operationId);
    return raw as unknown as SyncV1Change;
  });
  return { schema: SYNC_V1_SCHEMA, requestId: value.requestId, deviceId: value.deviceId, sinceCursor: value.sinceCursor, changes };
}

export function parseSyncV1RequestBody(body: string): SyncV1Request {
  if (encoder.encode(body).byteLength > SYNC_V1_MAX_BODY_BYTES) throw new Error("Sync v1 request exceeds the 64 KiB body limit.");
  let raw: unknown;
  try { raw = parseJsonNoDuplicateKeys(body); }
  catch { throw new Error("Sync v1 request is not valid duplicate-free UTF-8 JSON."); }
  return parseSyncV1Request(raw);
}

async function sha256Hex(bytes: Uint8Array, cryptoProvider: Crypto): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = new Uint8Array(await cryptoProvider.subtle.digest("SHA-256", copy.buffer));
  return [...digest].map((part) => part.toString(16).padStart(2, "0")).join("");
}

export async function prepareSyncV1Request(value: unknown, cryptoProvider: Crypto = globalThis.crypto): Promise<{ request: SyncV1Request; body: string; bodySha256: string }> {
  const request = parseSyncV1Request(value);
  for (const change of request.changes) {
    const payloadBytes = encoder.encode(canonicalJson(change.payload));
    if (await sha256Hex(payloadBytes, cryptoProvider) !== change.payloadSha256) throw new Error(`Sync v1 payload digest failed for operation ${change.operationId}.`);
  }
  const body = canonicalJson(request);
  const bytes = encoder.encode(body);
  if (bytes.byteLength > SYNC_V1_MAX_BODY_BYTES) throw new Error("Sync v1 request exceeds the 64 KiB body limit.");
  return { request, body, bodySha256: await sha256Hex(bytes, cryptoProvider) };
}

export async function verifySyncV1Request(value: unknown, cryptoProvider: Crypto = globalThis.crypto): Promise<SyncV1Request> {
  return (await prepareSyncV1Request(value, cryptoProvider)).request;
}

export async function parseSyncV1Response(value: unknown, request: SyncV1Request, exactBodySha256: string): Promise<SyncV1Response> {
  if (!isRecord(value) || !exactKeys(value, ["schema", "requestId", "requestSha256", "cursor", "results"]) ||
      value.schema !== SYNC_V1_ACK_SCHEMA || value.requestId !== request.requestId || value.requestSha256 !== exactBodySha256 ||
      !uint64(value.cursor) || !Array.isArray(value.results) || value.results.length !== request.changes.length ||
      encoder.encode(canonicalJson(value)).byteLength > SYNC_V1_MAX_BODY_BYTES || BigInt(value.cursor) < BigInt(request.sinceCursor)) {
    throw new Error("Sync v1 acknowledgement does not match the exact request body or cursor.");
  }
  const results = value.results.map((raw, index): SyncV1Result => {
    const operationId = request.changes[index]!.operationId;
    if (!isRecord(raw) || raw.operationId !== operationId) throw new Error("Sync v1 acknowledgement order does not match the request.");
    if ((raw.status === "applied" || raw.status === "replayed") &&
        (exactKeys(raw, ["operationId", "status"]) || (exactKeys(raw, ["operationId", "status", "entityRevision"]) && uint64(raw.entityRevision)))) {
      return raw as SyncV1Result;
    }
    if ((raw.status === "conflict" || raw.status === "rejected") && token(raw.code, 64) &&
        (exactKeys(raw, ["operationId", "status", "code"]) || (exactKeys(raw, ["operationId", "status", "code", "entityRevision"]) && uint64(raw.entityRevision)))) {
      return raw as SyncV1Result;
    }
    throw new Error("Sync v1 acknowledgement has an invalid per-operation result.");
  });
  return { schema: SYNC_V1_ACK_SCHEMA, requestId: value.requestId, requestSha256: value.requestSha256, cursor: value.cursor, results };
}

export async function parseSyncV1Snapshot(value: unknown, fromCursor: string, limit: number, cryptoProvider: Crypto = globalThis.crypto): Promise<SyncV1SnapshotPage> {
  if (!uint64(fromCursor) || !Number.isInteger(limit) || limit < 1 || limit > SYNC_V1_MAX_PAGE_SIZE || !isRecord(value) ||
      !exactKeys(value, ["schema", "fromCursor", "cursor", "hasMore", "changes"]) || value.schema !== SYNC_V1_SNAPSHOT_SCHEMA ||
      value.fromCursor !== fromCursor || !uint64(value.cursor) || BigInt(value.cursor) < BigInt(fromCursor) || typeof value.hasMore !== "boolean" ||
      !Array.isArray(value.changes) || value.changes.length > limit || encoder.encode(canonicalJson(value)).byteLength > SYNC_V1_MAX_BODY_BYTES) {
    throw new Error("Sync v1 snapshot page has invalid identity, cursor or bounds.");
  }
  let previousSequence = BigInt(fromCursor);
  const changes: SyncV1SnapshotChange[] = [];
  for (const raw of value.changes) {
    if (!isRecord(raw) || !exactKeys(raw, ["sequence", "entity", "mutation", "entityId", "entityRevision", "payload", "payloadSha256"]) ||
        !uint64(raw.sequence) || !uint64(raw.entityRevision) || !token(raw.entityId, 64) ||
        !checkOperation(String(raw.entity), String(raw.mutation)) || !sha256(raw.payloadSha256) || !isRecord(raw.payload) ||
        !payloadIsV1Json(raw.payload) || encoder.encode(canonicalJson(raw.payload)).byteLength > SYNC_V1_MAX_PAYLOAD_BYTES ||
        BigInt(raw.sequence) <= previousSequence || BigInt(raw.sequence) > BigInt(value.cursor) ||
        await sha256Hex(encoder.encode(canonicalJson(raw.payload)), cryptoProvider) !== raw.payloadSha256) {
      throw new Error("Sync v1 snapshot change is invalid, out of order or has a bad payload digest.");
    }
    previousSequence = BigInt(raw.sequence);
    changes.push(raw as unknown as SyncV1SnapshotChange);
  }
  if (value.hasMore && changes.length !== limit) throw new Error("Sync v1 snapshot page marked hasMore without filling the requested page.");
  return { schema: SYNC_V1_SNAPSHOT_SCHEMA, fromCursor, cursor: value.cursor, hasMore: value.hasMore, changes };
}
