import { describe, expect, it } from "vitest";
import { chooseConflict, MAX_SYNC_CHANGES, parseSyncRequest, parseSyncResponse, SYNC_SCHEMA, validateTransferCheckpoint, type SyncRequest } from "./syncProtocol";

function request(changes: readonly Record<string, unknown>[] = [{ changeId: "change-1", kind: "reading.position", entityId: "book-1", baseRevision: "r1", changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 42 } }]): SyncRequest {
  return parseSyncRequest({ schema: SYNC_SCHEMA, clientId: "web-client", deviceId: "paired-device", requestId: "request-1", cursor: null, changes });
}

describe("draft local-first Sync protocol", () => {
  it("accepts bounded position, statistics and annotation delta batches", () => {
    const parsed = request([
      { changeId: "p", kind: "reading.position", entityId: "book-1", baseRevision: null, changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 42 } },
      { changeId: "s", kind: "reading.stats", entityId: "day-2026-12-10", baseRevision: "r2", changedAt: "2026-12-10T12:00:00.000Z", payload: { secondsDelta: 120 } },
      { changeId: "a", kind: "annotation", entityId: "annotation-1", baseRevision: "r3", changedAt: "2026-12-10T12:00:00.000Z", payload: { operation: "upsert", text: "Synthetic note" } },
    ]);
    expect(parsed.changes).toHaveLength(3);
  });

  it("rejects duplicates, unsupported schema, oversized count, bad date and private oversized payloads", () => {
    const one = { changeId: "x", kind: "clipping", entityId: "c1", baseRevision: null, changedAt: "2026-12-10T12:00:00.000Z", payload: { text: "ok" } };
    expect(() => request([one, one])).toThrow(/repeats/);
    expect(() => request(Array.from({ length: MAX_SYNC_CHANGES + 1 }, (_, i) => ({ ...one, changeId: `x${i}` })))).toThrow(/100-change/);
    expect(() => request([{ ...one, changedAt: "yesterday" }])).toThrow(/timestamp/);
    expect(() => request([{ ...one, payload: { text: "x".repeat(33 * 1024) } }])).toThrow(/32 KiB/);
    expect(() => request([{ ...one, payload: { invalid: Number.NaN } }])).toThrow(/non-finite/);
    expect(() => parseSyncRequest({ ...request(), schema: "nooir-sync/2" })).toThrow(/schema/);
  });

  it("requires explicit matching acknowledgements and preserves unresolved conflicts", () => {
    const req = request();
    const response = parseSyncResponse({ schema: SYNC_SCHEMA, requestId: req.requestId, acceptedChangeIds: [], conflicts: [{ changeId: "change-1", serverRevision: "r2", serverPayload: { currentPage: 48 } }], nextCursor: "cursor-1" }, req);
    expect(response.conflicts[0]?.serverRevision).toBe("r2");
    expect(chooseConflict({ choice: "server" }, { page: 42 }, { page: 48 })).toEqual({ page: 48 });
    expect(chooseConflict({ choice: "local" }, { page: 42 }, { page: 48 })).toEqual({ page: 42 });
    expect(chooseConflict({ choice: "defer" }, { page: 42 }, { page: 48 })).toBeUndefined();
    expect(() => parseSyncResponse({ schema: SYNC_SCHEMA, requestId: req.requestId, acceptedChangeIds: ["unknown"], conflicts: [], nextCursor: null }, req)).toThrow(/unknown or duplicate/);
    expect(() => parseSyncResponse({ schema: SYNC_SCHEMA, requestId: req.requestId, acceptedChangeIds: [], conflicts: [], nextCursor: "cursor-skips-unacknowledged-change" }, req)).toThrow(/acknowledge or conflict every submitted change/);
    expect(() => parseSyncResponse({ schema: SYNC_SCHEMA, requestId: req.requestId, acceptedChangeIds: ["change-1"], conflicts: [{ changeId: "change-1", serverRevision: "r2", serverPayload: {} }], nextCursor: null }, req)).toThrow(/contradictory/);
    expect(() => parseSyncResponse({ schema: SYNC_SCHEMA, requestId: req.requestId, acceptedChangeIds: ["change-1"], conflicts: [], nextCursor: null, privateExtra: true }, req)).toThrow(/unsupported fields/);
  });

  it("validates safe canonical paths, content hash and acknowledged chunk boundaries", () => {
    const checkpoint = { transferId: "transfer-1", deviceId: "paired-device", canonicalPath: "/Books/Sample.epub", fileName: "Sample.epub", sizeBytes: 1000, sha256: "a".repeat(64), chunkSize: 256, acknowledgedOffset: 512, idempotencyKey: "retry-1" };
    expect(validateTransferCheckpoint(checkpoint).acknowledgedOffset).toBe(512);
    expect(() => validateTransferCheckpoint({ ...checkpoint, canonicalPath: "/Books/../secret" })).toThrow(/malformed/);
    expect(() => validateTransferCheckpoint({ ...checkpoint, canonicalPath: "/Books/Other.epub" })).toThrow(/malformed/);
    expect(() => validateTransferCheckpoint({ ...checkpoint, acknowledgedOffset: 513 })).toThrow(/malformed/);
    expect(() => validateTransferCheckpoint({ ...checkpoint, sha256: "unsigned" })).toThrow(/malformed/);
    expect(() => validateTransferCheckpoint({ ...checkpoint, chunkSize: 2 * 1024 * 1024 })).toThrow(/malformed/);
  });
});
