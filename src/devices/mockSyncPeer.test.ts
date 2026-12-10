import { describe, expect, it } from "vitest";
import { MockSyncPeer, createMockSyncRequest } from "./mockSyncPeer";
import { parseSyncResponse } from "./syncProtocol";

function change(changeId: string, baseRevision: string | null, currentPage: number) {
  return { changeId, kind: "reading.position" as const, entityId: "book-1", baseRevision, changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage } };
}

describe("explicitly simulated local Sync peer", () => {
  it("applies a change once and safely replays an idempotent request after a lost response", async () => {
    const peer = new MockSyncPeer();
    const req = createMockSyncRequest({ clientId: "browser-1", deviceId: "fixture-device", requestId: "request-1", cursor: null, changes: [change("delta-1", null, 12)] });
    const first = await peer.exchange(req);
    const retry = await peer.exchange(req);
    expect(first).toEqual(retry);
    expect(parseSyncResponse(retry, req).acceptedChangeIds).toEqual(["delta-1"]);
    expect(peer.inspect("reading.position", "book-1")).toEqual({ revision: "mock-r1", payload: { currentPage: 12 } });
    expect(peer.simulated).toBe(true);
  });

  it("returns stale revisions as explicit conflicts and preserves the server value until user choice", async () => {
    const peer = new MockSyncPeer();
    const req = createMockSyncRequest({ clientId: "browser-1", deviceId: "fixture-device", requestId: "request-1", cursor: null, changes: [change("delta-1", null, 12)] });
    await peer.exchange(req);
    const stale = createMockSyncRequest({ clientId: "browser-2", deviceId: "fixture-device", requestId: "request-2", cursor: "mock-cursor-1", changes: [change("delta-2", null, 24)] });
    const response = await peer.exchange(stale);
    expect(parseSyncResponse(response, stale).conflicts).toEqual([{ changeId: "delta-2", serverRevision: "mock-r1", serverPayload: { currentPage: 12 } }]);
    expect(peer.inspect("reading.position", "book-1")?.payload).toEqual({ currentPage: 12 });
  });

  it("rejects idempotency-key reuse with changed content", async () => {
    const peer = new MockSyncPeer();
    const first = createMockSyncRequest({ clientId: "browser-1", deviceId: "fixture-device", requestId: "same-request", cursor: null, changes: [change("delta-1", null, 12)] });
    await peer.exchange(first);
    const altered = createMockSyncRequest({ clientId: "browser-1", deviceId: "fixture-device", requestId: "same-request", cursor: null, changes: [change("delta-1", null, 18)] });
    await expect(peer.exchange(altered)).rejects.toThrow(/different content/);
  });
});
