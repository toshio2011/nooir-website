import { parseSyncRequest, SYNC_SCHEMA, type SyncChange, type SyncConflict, type SyncRequest, type SyncResponse } from "./syncProtocol";

type StoredValue = { revision: string; payload: Record<string, unknown> };
type CachedReply = { fingerprint: string; response: SyncResponse };

/** In-memory test peer only. It makes no fetch, IndexedDB, LAN, or device request. */
export class MockSyncPeer {
  readonly simulated = true as const;
  private readonly records = new Map<string, StoredValue>();
  private readonly replies = new Map<string, CachedReply>();
  private sequence = 0;

  async exchange(raw: unknown): Promise<SyncResponse> {
    const request = parseSyncRequest(raw);
    const fingerprint = JSON.stringify(request);
    const cached = this.replies.get(request.requestId);
    if (cached) {
      if (cached.fingerprint !== fingerprint) throw new Error("Mock Sync rejected a reused request ID with different content.");
      return structuredClone(cached.response);
    }

    const acceptedChangeIds: string[] = [];
    const conflicts: SyncConflict[] = [];
    for (const change of request.changes) {
      const key = `${change.kind}\u0000${change.entityId}`;
      const existing = this.records.get(key);
      if ((existing?.revision ?? null) !== change.baseRevision) {
        if (existing) conflicts.push({ changeId: change.changeId, serverRevision: existing.revision, serverPayload: structuredClone(existing.payload) });
        continue;
      }
      const revision = `mock-r${++this.sequence}`;
      this.records.set(key, { revision, payload: structuredClone(change.payload) });
      acceptedChangeIds.push(change.changeId);
    }
    const response: SyncResponse = {
      schema: SYNC_SCHEMA,
      requestId: request.requestId,
      acceptedChangeIds,
      conflicts,
      nextCursor: `mock-cursor-${this.sequence}`,
    };
    this.replies.set(request.requestId, { fingerprint, response });
    return structuredClone(response);
  }

  /** Test-only seed simulates an edit made by another client/device. */
  seed(change: Pick<SyncChange, "kind" | "entityId" | "payload">, revision = `mock-seed-${this.sequence + 1}`): void {
    this.records.set(`${change.kind}\u0000${change.entityId}`, { revision, payload: structuredClone(change.payload) });
  }

  inspect(kind: SyncChange["kind"], entityId: string): StoredValue | undefined {
    const found = this.records.get(`${kind}\u0000${entityId}`);
    return found && structuredClone(found);
  }
}

export function createMockSyncRequest(input: Omit<SyncRequest, "schema">): SyncRequest {
  return parseSyncRequest({ ...input, schema: SYNC_SCHEMA });
}
