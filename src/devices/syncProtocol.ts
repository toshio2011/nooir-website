/** Draft, transport-neutral Sync wire contract. No persistence or network writes are implemented. */
import { canonicalJson } from "./canonicalJson.ts";

export const SYNC_SCHEMA = "nooir-sync/1" as const;
export const MAX_SYNC_CHANGES = 100;
export const MAX_SYNC_BATCH_BYTES = 256 * 1024;
export const MAX_SYNC_CHANGE_BYTES = 32 * 1024;
export const MAX_TRANSFER_CHUNK_BYTES = 1024 * 1024;

export type SyncChangeKind = "reading.position" | "reading.stats" | "annotation" | "clipping";
export type SyncChange = {
  changeId: string;
  kind: SyncChangeKind;
  entityId: string;
  baseRevision: string | null;
  changedAt: string;
  payload: Record<string, unknown>;
};
export type SyncRequest = {
  schema: typeof SYNC_SCHEMA;
  clientId: string;
  deviceId: string;
  requestId: string;
  cursor: string | null;
  changes: readonly SyncChange[];
};
export type SyncConflict = {
  changeId: string;
  serverRevision: string;
  serverPayload: Record<string, unknown>;
};
export type SyncResponse = {
  schema: typeof SYNC_SCHEMA;
  requestId: string;
  acceptedChangeIds: readonly string[];
  conflicts: readonly SyncConflict[];
  nextCursor: string | null;
};
export type ConflictDecision = { choice: "server" | "local" | "defer" };
export type TransferCheckpoint = {
  transferId: string;
  deviceId: string;
  canonicalPath: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  chunkSize: number;
  acknowledgedOffset: number;
  idempotencyKey: string;
};

const encoder = new TextEncoder();
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const revision = (value: unknown): value is string | null => value === null || text(value, 128);
const dateTime = (value: unknown): value is string => typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const kinds = new Set<SyncChangeKind>(["reading.position", "reading.stats", "annotation", "clipping"]);

function object(value: unknown, name: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${name} must be an object.`);
  return value;
}

function validatePayload(value: unknown, name: string): Record<string, unknown> {
  const payload = object(value, name);
  if (encoder.encode(canonicalJson(payload)).length > MAX_SYNC_CHANGE_BYTES) throw new Error(`${name} exceeds the 32 KiB payload limit.`);
  return payload;
}

/** Rejects oversized, duplicate, malformed batches before any future adapter can send them. */
export function parseSyncRequest(value: unknown): SyncRequest {
  const root = object(value, "Sync request");
  if (Object.keys(root).sort().join(",") !== "changes,clientId,cursor,deviceId,requestId,schema" || root.schema !== SYNC_SCHEMA || !Array.isArray(root.changes)) throw new Error("Sync request has unsupported fields or schema.");
  if (!text(root.clientId, 128) || !text(root.deviceId, 128) || !text(root.requestId, 128) || !(root.cursor === null || text(root.cursor, 512))) throw new Error("Sync request identity or cursor is invalid.");
  if (root.changes.length > MAX_SYNC_CHANGES) throw new Error("Sync request exceeds the 100-change batch limit.");
  const changes = root.changes.map((value): SyncChange => {
    const change = object(value, "Sync change");
    if (Object.keys(change).sort().join(",") !== "baseRevision,changeId,changedAt,entityId,kind,payload" || !text(change.changeId, 128) || !text(change.entityId, 256) || !kinds.has(change.kind as SyncChangeKind) || !revision(change.baseRevision) || !dateTime(change.changedAt)) throw new Error("Sync change identity, kind, revision or timestamp is invalid.");
    return { changeId: change.changeId, kind: change.kind as SyncChangeKind, entityId: change.entityId, baseRevision: change.baseRevision, changedAt: change.changedAt, payload: validatePayload(change.payload, "Sync change") };
  });
  if (new Set(changes.map((change) => change.changeId)).size !== changes.length) throw new Error("Sync request repeats a change ID.");
  const request = { schema: SYNC_SCHEMA, clientId: root.clientId, deviceId: root.deviceId, requestId: root.requestId, cursor: root.cursor, changes } as const;
  if (encoder.encode(canonicalJson(request)).length > MAX_SYNC_BATCH_BYTES) throw new Error("Sync request exceeds the 256 KiB batch limit.");
  return request;
}

/** Validate the per-request ack/conflict envelope; callers must persist cursor only after validation. */
export function parseSyncResponse(value: unknown, request: SyncRequest): SyncResponse {
  const root = object(value, "Sync response");
  if (Object.keys(root).sort().join(",") !== "acceptedChangeIds,conflicts,nextCursor,requestId,schema" || root.schema !== SYNC_SCHEMA || root.requestId !== request.requestId || !Array.isArray(root.acceptedChangeIds) || !Array.isArray(root.conflicts) || !(root.nextCursor === null || text(root.nextCursor, 512))) throw new Error("Sync response has unsupported fields or does not match its request.");
  if (encoder.encode(canonicalJson(root)).length > MAX_SYNC_BATCH_BYTES || root.conflicts.length > request.changes.length) throw new Error("Sync response exceeds the bounded response size.");
  const submitted = new Set(request.changes.map((change) => change.changeId));
  const accepted = root.acceptedChangeIds;
  if (accepted.length > request.changes.length || accepted.some((id) => !text(id, 128) || !submitted.has(id)) || new Set(accepted).size !== accepted.length) throw new Error("Sync response acknowledges an unknown or duplicate change.");
  const conflicts = root.conflicts.map((value): SyncConflict => {
    const conflict = object(value, "Sync conflict");
    if (Object.keys(conflict).sort().join(",") !== "changeId,serverPayload,serverRevision" || !text(conflict.changeId, 128) || !submitted.has(conflict.changeId) || !text(conflict.serverRevision, 128)) throw new Error("Sync conflict is invalid or refers to an unknown change.");
    return { changeId: conflict.changeId, serverRevision: conflict.serverRevision, serverPayload: validatePayload(conflict.serverPayload, "Conflict payload") };
  });
  if (new Set(conflicts.map((conflict) => conflict.changeId)).size !== conflicts.length || conflicts.some((conflict) => accepted.includes(conflict.changeId))) throw new Error("Sync response has duplicate or contradictory acknowledgements.");
  if (new Set([...accepted, ...conflicts.map((conflict) => conflict.changeId)]).size !== request.changes.length) throw new Error("Sync response must acknowledge or conflict every submitted change before advancing its cursor.");
  return { schema: SYNC_SCHEMA, requestId: root.requestId, acceptedChangeIds: accepted as string[], conflicts, nextCursor: root.nextCursor };
}

/** Conflict changes remain explicit; no last-write-wins or date-based merge is assumed. */
export function chooseConflict<T>(decision: ConflictDecision, local: T, server: T): T | undefined {
  if (decision.choice === "server") return server;
  if (decision.choice === "local") return local;
  return undefined;
}

/** Validates a resumable upload receipt before resuming at the device-confirmed byte boundary. */
export function validateTransferCheckpoint(value: unknown): TransferCheckpoint {
  const checkpoint = object(value, "Transfer checkpoint");
  const keys = "acknowledgedOffset,canonicalPath,chunkSize,deviceId,fileName,idempotencyKey,sha256,sizeBytes,transferId";
  const pathSegments = typeof checkpoint.canonicalPath === "string" && checkpoint.canonicalPath.startsWith("/") ? checkpoint.canonicalPath.slice(1).split("/") : [];
  if (Object.keys(checkpoint).sort().join(",") !== keys || !text(checkpoint.transferId, 128) || !text(checkpoint.deviceId, 128) || !text(checkpoint.fileName, 255) ||
    typeof checkpoint.canonicalPath !== "string" || !checkpoint.canonicalPath.startsWith("/") || checkpoint.canonicalPath.includes("\\") || pathSegments.some((part) => part === "" || part === "." || part === "..") || pathSegments.at(-1) !== checkpoint.fileName ||
    !Number.isSafeInteger(checkpoint.sizeBytes) || Number(checkpoint.sizeBytes) < 0 || Number(checkpoint.sizeBytes) > 1024 * 1024 * 1024 ||
    !Number.isSafeInteger(checkpoint.chunkSize) || Number(checkpoint.chunkSize) < 1 || Number(checkpoint.chunkSize) > MAX_TRANSFER_CHUNK_BYTES ||
    !Number.isSafeInteger(checkpoint.acknowledgedOffset) || Number(checkpoint.acknowledgedOffset) < 0 || Number(checkpoint.acknowledgedOffset) > Number(checkpoint.sizeBytes) ||
    (Number(checkpoint.acknowledgedOffset) !== Number(checkpoint.sizeBytes) && Number(checkpoint.acknowledgedOffset) % Number(checkpoint.chunkSize) !== 0) ||
    typeof checkpoint.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(checkpoint.sha256) || !text(checkpoint.idempotencyKey, 128)) {
    throw new Error("Transfer checkpoint is malformed or outside the supported bounds.");
  }
  return checkpoint as TransferCheckpoint;
}
