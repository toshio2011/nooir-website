import { describe, expect, it } from "vitest";
import { canonicalJson } from "./canonicalJson";
import { sha256Hex } from "../installer/manifest";
import {
  parseSyncV1Request, parseSyncV1RequestBody, parseSyncV1Response, parseSyncV1Snapshot,
  prepareSyncV1Request, type SyncV1Request,
} from "./syncV1Protocol";

async function request(deviceId = "fixture-device"): Promise<SyncV1Request> {
  const payload = { bookId: "book-1", page: 27 };
  return parseSyncV1Request({
    schema: "nooir.sync.changes.v1", deviceId, requestId: "1".repeat(32), sinceCursor: "0",
    changes: [{ operationId: "2".repeat(32), entity: "progress", entityId: "book-1:position", mutation: "upsert",
      baseRevision: "0", payloadSha256: await sha256Hex(new TextEncoder().encode(canonicalJson(payload))), payload }],
  });
}

describe("Folio Sync v1 exact wire validation", () => {
  it("validates payload hashes, accepted entities and mutation combinations", async () => {
    const prepared = await prepareSyncV1Request(await request());
    expect(prepared.bodySha256).toMatch(/^[a-f0-9]{64}$/);
    expect(parseSyncV1RequestBody(prepared.body)).toMatchObject({ schema: "nooir.sync.changes.v1", changes: [{ entity: "progress" }] });
    const invalid = await request();
    invalid.changes[0]!.payload.page = 28;
    await expect(prepareSyncV1Request(invalid)).rejects.toThrow(/payload digest/i);
    const session = await request();
    expect(() => parseSyncV1Request({ ...session, changes: [{ ...session.changes[0], entity: "reading_session", mutation: "append" }] })).not.toThrow();
    expect(() => parseSyncV1Request({ ...session, changes: [{ ...session.changes[0], entity: "reading_session", mutation: "upsert" }] })).toThrow(/entity, mutation/i);
  });

  it("enforces contract IDs, entity tokens, cursors, 8 KiB payload and 64 KiB body bounds", async () => {
    const valid = await request();
    expect(() => parseSyncV1Request({ ...valid, requestId: "0".repeat(32) })).toThrow(/identity/i);
    expect(() => parseSyncV1Request({ ...valid, deviceId: "bad/slash" })).toThrow(/identity/i);
    expect(() => parseSyncV1Request({ ...valid, sinceCursor: "01" })).toThrow(/cursor/i);
    expect(() => parseSyncV1Request({ ...valid, changes: [{ ...valid.changes[0], entityId: "bad/id" }] })).toThrow(/invalid ID/i);
    const largePayload = { text: "x".repeat(8 * 1024) };
    const tooLarge = { ...valid, changes: [{ ...valid.changes[0], payload: largePayload, payloadSha256: "a".repeat(64) }] };
    expect(() => parseSyncV1Request(tooLarge)).toThrow(/bounded payload/i);
    expect(() => parseSyncV1Request({ ...valid, changes: Array.from({ length: 17 }, (_, index) => ({ ...valid.changes[0], operationId: (index + 1).toString(16).padStart(32, "0") })) })).toThrow(/operation count/i);
    expect(() => parseSyncV1RequestBody(`{"pad":"${"x".repeat(65 * 1024)}"}`)).toThrow(/64 KiB/i);
    expect(() => parseSyncV1RequestBody('{"schema":"nooir.sync.changes.v1","schema":"nooir.sync.changes.v1"}')).toThrow(/duplicate-free/i);
  });

  it("binds ordered acknowledgements to the exact serialized HTTP body", async () => {
    const prepared = await prepareSyncV1Request(await request());
    const response = { schema: "nooir.sync.ack.v1", requestId: prepared.request.requestId,
      requestSha256: prepared.bodySha256, cursor: "1",
      results: [{ operationId: prepared.request.changes[0]!.operationId, status: "applied", entityRevision: "1" }] };
    await expect(parseSyncV1Response(response, prepared.request, prepared.bodySha256)).resolves.toMatchObject({ cursor: "1", results: [{ status: "applied" }] });
    await expect(parseSyncV1Response({ ...response, requestSha256: "0".repeat(64) }, prepared.request, prepared.bodySha256)).rejects.toThrow(/exact request body/i);
    await expect(parseSyncV1Response({ ...response, results: [{ ...response.results[0], operationId: "3".repeat(32) }] }, prepared.request, prepared.bodySha256)).rejects.toThrow(/order/i);
    await expect(parseSyncV1Response({ ...response, cursor: "0" }, { ...prepared.request, sinceCursor: "1" }, prepared.bodySha256)).rejects.toThrow(/cursor/i);
    const nonCanonicalButEquivalentBody = ` ${prepared.body}`;
    const parsed = parseSyncV1RequestBody(nonCanonicalButEquivalentBody);
    expect(await prepareSyncV1Request(parsed)).toMatchObject({ request: prepared.request });
    const rawBodyDigest = await sha256Hex(new TextEncoder().encode(nonCanonicalButEquivalentBody));
    expect(rawBodyDigest).not.toBe(prepared.bodySha256);
    await expect(parseSyncV1Response({ ...response, requestSha256: rawBodyDigest }, parsed, rawBodyDigest)).resolves.toBeDefined();
  });

  it("validates ordered snapshot pages and each payload digest", async () => {
    const payload = { position: 4 };
    const digest = await sha256Hex(new TextEncoder().encode(canonicalJson(payload)));
    const page = { schema: "nooir.sync.snapshot.v1", fromCursor: "0", cursor: "1", hasMore: false,
      changes: [{ sequence: "1", entity: "progress", mutation: "upsert", entityId: "book-1", entityRevision: "1", payload, payloadSha256: digest }] };
    await expect(parseSyncV1Snapshot(page, "0", 16)).resolves.toMatchObject({ cursor: "1", changes: [{ sequence: "1" }] });
    await expect(parseSyncV1Snapshot({ ...page, changes: [{ ...page.changes[0], payloadSha256: "0".repeat(64) }] }, "0", 16)).rejects.toThrow(/payload digest/i);
  });
});
