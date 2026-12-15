import { describe, expect, it } from "vitest";
import { canonicalJson } from "./canonicalJson";
import { sha256Hex } from "../installer/manifest";
import { parseSyncV1Request, parseSyncV1Response, verifySyncV1Request, type SyncV1Request } from "./syncV1Protocol";

async function request(deviceId = "fixture-device"): Promise<SyncV1Request> {
  const payload = { bookId: "book-1", page: 27 };
  return parseSyncV1Request({
    schema: "nooir-sync/1", deviceId, requestId: "1".repeat(32), sinceCursor: null,
    changes: [{ operationId: "2".repeat(32), entityType: "reading.position", entityId: "book-1", operation: "upsert",
      baseRevision: null, payloadSha256: await sha256Hex(new TextEncoder().encode(canonicalJson(payload))), payload }],
  });
}

describe("Master Sync v1 wire validation", () => {
  it("validates the payload hash before a paired relay sends a bounded batch", async () => {
    await expect(verifySyncV1Request(await request())).resolves.toMatchObject({ schema: "nooir-sync/1", changes: [{ entityType: "reading.position" }] });
    const invalid = await request();
    invalid.changes[0]!.payload.page = 28;
    await expect(verifySyncV1Request(invalid)).rejects.toThrow(/payload digest/i);
  });

  it("enforces stable 128-bit ids, canonical uint64 cursors and operation rules", async () => {
    const valid = await request();
    expect(() => parseSyncV1Request({ ...valid, requestId: "not-a-stable-id" })).toThrow(/identity/i);
    expect(() => parseSyncV1Request({ ...valid, sinceCursor: "01" })).toThrow(/cursor/i);
    expect(() => parseSyncV1Request({ ...valid, changes: [{ ...valid.changes[0], operation: "append" }] })).toThrow(/unsupported entity/i);
    expect(() => parseSyncV1Request({ ...valid, changes: Array.from({ length: 17 }, (_, index) => ({ ...valid.changes[0], operationId: index.toString(16).padStart(32, "0") })) })).toThrow(/operation count/i);
  });

  it("binds every response to the exact request and validates per-operation outcomes", async () => {
    const submitted = await request();
    const digest = await sha256Hex(new TextEncoder().encode(canonicalJson(submitted)));
    const response = { requestId: submitted.requestId, requestDigest: digest, serverRevision: "1",
      results: [{ operationId: submitted.changes[0]!.operationId, status: "applied" }], nextCursor: "1", snapshot: { revision: "1", cursor: "1" } };
    await expect(parseSyncV1Response(response, submitted)).resolves.toMatchObject({ results: [{ status: "applied" }], nextCursor: "1" });
    await expect(parseSyncV1Response({ ...response, requestDigest: "0".repeat(64) }, submitted)).rejects.toThrow(/does not match/i);
    await expect(parseSyncV1Response({ ...response, results: [{ operationId: "3".repeat(32), status: "applied" }] }, submitted)).rejects.toThrow(/unknown operation/i);
    const advanced = { ...submitted, sinceCursor: "1" };
    const advancedDigest = await sha256Hex(new TextEncoder().encode(canonicalJson(advanced)));
    await expect(parseSyncV1Response({ ...response, requestDigest: advancedDigest, nextCursor: "0" }, advanced)).rejects.toThrow(/moved backwards/i);
  });
});
