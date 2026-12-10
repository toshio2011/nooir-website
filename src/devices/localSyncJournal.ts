import {
  parseSyncRequest,
  parseSyncResponse,
  SYNC_SCHEMA,
  type ConflictDecision,
  type SyncChange,
  type SyncRequest,
  type SyncResponse,
} from "./syncProtocol";

export const LOCAL_SYNC_DB = "nooir-browser-sync-staging-v1";
export const MAX_LOCAL_SYNC_DRAFTS = 50;
export const MAX_LOCAL_SYNC_BYTES = 5 * 1024 * 1024;
export const MAX_LOCAL_SYNC_CONFLICTS = 250;
export const MAX_LOCAL_SYNC_RECEIPTS = 50;
export const MAX_IMPORTED_SYNC_BYTES = 320 * 1024;

export type StagedSyncDraft = { request: SyncRequest; createdAt: number; updatedAt: number; byteLength: number };
export type StagedConflict = {
  conflictId: string;
  requestId: string;
  clientId: string;
  deviceId: string;
  localChange: SyncChange;
  serverRevision: string;
  serverPayload: Record<string, unknown>;
  status: "open" | "local-resubmitted" | "incoming-selected";
  createdAt: number;
  updatedAt: number;
  resolutionRequestId?: string;
};
export type SyncJournalOptions = {
  indexedDB?: IDBFactory;
  databaseName?: string;
  now?: () => number;
  makeId?: () => string;
};

type CursorRecord = { deviceId: string; cursor: string; updatedAt: number };
type ReceiptRecord = { requestId: string; responseJson: string; processedAt: number };
type DraftRecord = StagedSyncDraft & { requestId: string };

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(",")}}`;
  }
  const json = JSON.stringify(value);
  if (json === undefined) throw new Error("Sync JSON contains an unsupported value.");
  return json;
}

function resultOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Browser sync staging read failed."));
  });
}

function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Browser sync staging transaction was cancelled."));
    transaction.onerror = () => reject(transaction.error ?? new Error("Browser sync staging transaction failed."));
  });
}

function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts", { keyPath: "requestId" });
      if (!db.objectStoreNames.contains("conflicts")) db.createObjectStore("conflicts", { keyPath: "conflictId" });
      if (!db.objectStoreNames.contains("cursors")) db.createObjectStore("cursors", { keyPath: "deviceId" });
      if (!db.objectStoreNames.contains("receipts")) db.createObjectStore("receipts", { keyPath: "requestId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Browser sync staging database could not be opened."));
    request.onblocked = () => reject(new Error("Close another Nooir tab to update local sync staging."));
  });
}

function safeDraft(raw: unknown): StagedSyncDraft {
  if (!raw || typeof raw !== "object") throw new Error("Stored sync draft is malformed.");
  const value = raw as Partial<StagedSyncDraft>;
  const request = parseSyncRequest(value.request);
  const json = JSON.stringify(request);
  if (new TextEncoder().encode(json).length > MAX_IMPORTED_SYNC_BYTES || !Number.isSafeInteger(value.createdAt) || !Number.isSafeInteger(value.updatedAt)) {
    throw new Error("Stored sync draft is outside the supported bounds.");
  }
  return { request, createdAt: Number(value.createdAt), updatedAt: Number(value.updatedAt), byteLength: new TextEncoder().encode(json).length };
}

export function createLocalSyncJournal(options: SyncJournalOptions = {}) {
  const factory = options.indexedDB ?? globalThis.indexedDB;
  if (!factory) throw new Error("This browser does not provide IndexedDB for local sync staging.");
  const name = options.databaseName ?? LOCAL_SYNC_DB;
  const now = options.now ?? Date.now;
  const makeId = options.makeId ?? (() => globalThis.crypto.randomUUID());
  let dbPromise: Promise<IDBDatabase> | undefined;
  const db = () => dbPromise ??= openDatabase(factory, name);

  async function getCursor(deviceId: string): Promise<string | null> {
    const database = await db();
    const transaction = database.transaction("cursors", "readonly");
    const record = await resultOf(transaction.objectStore("cursors").get(deviceId) as IDBRequest<CursorRecord | undefined>);
    await done(transaction);
    return record?.cursor ?? null;
  }

  async function getReceipt(requestId: string): Promise<ReceiptRecord | undefined> {
    const database = await db();
    const transaction = database.transaction("receipts", "readonly");
    const record = await resultOf(transaction.objectStore("receipts").get(requestId) as IDBRequest<ReceiptRecord | undefined>);
    await done(transaction);
    return record;
  }

  async function getDraft(requestId: string): Promise<StagedSyncDraft | undefined> {
    const database = await db();
    const transaction = database.transaction("drafts", "readonly");
    const value = await resultOf(transaction.objectStore("drafts").get(requestId) as IDBRequest<DraftRecord | undefined>);
    await done(transaction);
    return value ? safeDraft(value) : undefined;
  }

  return {
    async stageRequest(raw: unknown): Promise<StagedSyncDraft> {
      const request = parseSyncRequest(raw);
      if (request.changes.length === 0) throw new Error("A Sync staging draft must contain at least one change.");
      const json = JSON.stringify(request);
      const byteLength = new TextEncoder().encode(json).length;
      if (byteLength > MAX_IMPORTED_SYNC_BYTES) throw new Error("Sync request file exceeds the local staging size limit.");
      const database = await db();
      const transaction = database.transaction("drafts", "readwrite");
      const store = transaction.objectStore("drafts");
      let failure: Error | undefined;
      let output: StagedSyncDraft | undefined;
      const existingRequest = store.get(request.requestId);
      existingRequest.onsuccess = () => {
        const existing = existingRequest.result as DraftRecord | undefined;
        if (existing) {
          if (JSON.stringify(existing.request) !== json) {
            failure = new Error("This request ID already stores different content.");
            transaction.abort();
            return;
          }
          output = safeDraft(existing);
          return;
        }
        const allRequest = store.getAll();
        allRequest.onsuccess = () => {
          const all = allRequest.result as DraftRecord[];
          const totalBytes = all.reduce((sum, item) => sum + safeDraft(item).byteLength, 0);
          if (all.length >= MAX_LOCAL_SYNC_DRAFTS || totalBytes + byteLength > MAX_LOCAL_SYNC_BYTES) {
            failure = new Error("Browser-local Sync staging is full. Export or discard an older draft first.");
            transaction.abort();
            return;
          }
          const timestamp = now();
          const record: DraftRecord = { requestId: request.requestId, request, createdAt: timestamp, updatedAt: timestamp, byteLength };
          store.add(record);
          output = safeDraft(record);
        };
      };
      try { await done(transaction); } catch (error) { throw failure ?? error; }
      if (!output) throw new Error("Sync draft could not be staged.");
      return output;
    },

    async listDrafts(): Promise<StagedSyncDraft[]> {
      const database = await db();
      const transaction = database.transaction("drafts", "readonly");
      const records = await resultOf(transaction.objectStore("drafts").getAll() as IDBRequest<DraftRecord[]>);
      await done(transaction);
      return records.map(safeDraft).sort((a, b) => a.createdAt - b.createdAt || a.request.requestId.localeCompare(b.request.requestId));
    },

    async exportRequest(requestId: string): Promise<string> {
      const draft = await getDraft(requestId);
      if (!draft) throw new Error("Sync draft was not found in this browser.");
      return `${JSON.stringify(draft.request, null, 2)}\n`;
    },

    async discardDraft(requestId: string): Promise<void> {
      const database = await db();
      const transaction = database.transaction("drafts", "readwrite");
      transaction.objectStore("drafts").delete(requestId);
      await done(transaction);
    },

    async getCursor(deviceId: string): Promise<string | null> {
      return getCursor(deviceId);
    },

    async listConflicts(): Promise<StagedConflict[]> {
      const database = await db();
      const transaction = database.transaction("conflicts", "readonly");
      const records = await resultOf(transaction.objectStore("conflicts").getAll() as IDBRequest<StagedConflict[]>);
      await done(transaction);
      return records.sort((a, b) => b.updatedAt - a.updatedAt || a.conflictId.localeCompare(b.conflictId));
    },

    async clearResolvedConflicts(): Promise<number> {
      const database = await db();
      const transaction = database.transaction("conflicts", "readwrite");
      const store = transaction.objectStore("conflicts");
      const request = store.getAll();
      let removed = 0;
      request.onsuccess = () => {
        for (const conflict of request.result as StagedConflict[]) {
          if (conflict.status !== "open") { store.delete(conflict.conflictId); removed++; }
        }
      };
      await done(transaction);
      return removed;
    },

    async applyResponse(requestId: string, rawResponse: unknown): Promise<{ response: SyncResponse; replayed: boolean }> {
      const receipt = await getReceipt(requestId);
      if (receipt) {
        if (receipt.responseJson !== stableJson(rawResponse)) throw new Error("A different response was already committed for this request ID.");
        return { response: JSON.parse(receipt.responseJson) as SyncResponse, replayed: true };
      }
      const staged = await getDraft(requestId);
      if (!staged) throw new Error("Import a matching staged Sync request before applying its response.");
      const response = parseSyncResponse(rawResponse, staged.request);
      const responseJson = stableJson(response);
      const database = await db();
      const transaction = database.transaction(["drafts", "conflicts", "cursors", "receipts"], "readwrite");
      const drafts = transaction.objectStore("drafts");
      const conflicts = transaction.objectStore("conflicts");
      const cursors = transaction.objectStore("cursors");
      const receipts = transaction.objectStore("receipts");
      let failure: Error | undefined;
      let replayed = false;
      const receiptRequest = receipts.get(requestId);
      receiptRequest.onsuccess = () => {
        const receipt = receiptRequest.result as ReceiptRecord | undefined;
        if (receipt) {
          if (receipt.responseJson !== responseJson) {
            failure = new Error("A different response was already committed for this request ID.");
            transaction.abort();
            return;
          }
          replayed = true;
          return;
        }
        const currentRequest = drafts.get(requestId);
        currentRequest.onsuccess = () => {
          const current = currentRequest.result as DraftRecord | undefined;
          if (!current || JSON.stringify(parseSyncRequest(current.request)) !== JSON.stringify(staged.request)) {
            failure = new Error("The staged Sync request changed before its response was committed.");
            transaction.abort();
            return;
          }
          let checked: SyncResponse;
          try { checked = parseSyncResponse(rawResponse, current.request); }
          catch (error) { failure = error instanceof Error ? error : new Error(String(error)); transaction.abort(); return; }
          const conflictById = new Map(checked.conflicts.map((item) => [item.changeId, item]));
          const conflictRead = conflicts.getAll();
          conflictRead.onsuccess = () => {
            const existingConflicts = conflictRead.result as StagedConflict[];
            const newConflictCount = checked.conflicts.filter((item) => !existingConflicts.some((entry) => entry.conflictId === `${requestId}:${item.changeId}`)).length;
            if (existingConflicts.length + newConflictCount > MAX_LOCAL_SYNC_CONFLICTS) {
              failure = new Error("Browser-local Sync conflict storage is full. Export or clear resolved conflicts first.");
              transaction.abort();
              return;
            }
            for (const change of current.request.changes) {
              const conflict = conflictById.get(change.changeId);
              if (conflict) {
              const record: StagedConflict = {
                conflictId: `${requestId}:${change.changeId}`, requestId, clientId: current.request.clientId, deviceId: current.request.deviceId,
                localChange: change, serverRevision: conflict.serverRevision, serverPayload: conflict.serverPayload,
                status: "open", createdAt: now(), updatedAt: now(),
              };
              conflicts.put(record);
              }
            }
            const cursorRead = cursors.get(current.request.deviceId);
            cursorRead.onsuccess = () => {
              const cursorRecord = cursorRead.result as CursorRecord | undefined;
              if ((cursorRecord?.cursor ?? null) !== current.request.cursor) {
                failure = new Error("This response is stale: the browser cursor changed after its request was staged. Re-export using the current cursor.");
                transaction.abort();
                return;
              }
              drafts.delete(requestId);
              if (checked.nextCursor !== null) cursors.put({ deviceId: current.request.deviceId, cursor: checked.nextCursor, updatedAt: now() } satisfies CursorRecord);
              const processedAt = now();
              receipts.put({ requestId, responseJson, processedAt } satisfies ReceiptRecord);
              const allReceipts = receipts.getAll();
              allReceipts.onsuccess = () => {
                const records = (allReceipts.result as ReceiptRecord[]).sort((a, b) => a.processedAt - b.processedAt || a.requestId.localeCompare(b.requestId));
                for (const stale of records.slice(0, Math.max(0, records.length - MAX_LOCAL_SYNC_RECEIPTS))) receipts.delete(stale.requestId);
              };
            };
          };
        };
      };
      try { await done(transaction); } catch (error) { throw failure ?? error; }
      return { response, replayed };
    },

    async resolveConflict(conflictId: string, decision: ConflictDecision["choice"]): Promise<StagedSyncDraft | StagedConflict> {
      const database = await db();
      const read = database.transaction("conflicts", "readonly");
      const existing = await resultOf(read.objectStore("conflicts").get(conflictId) as IDBRequest<StagedConflict | undefined>);
      await done(read);
      if (!existing) throw new Error("Sync conflict was not found in this browser.");
      if (existing.status !== "open") return existing;
      if (decision === "defer") return existing;
      if (decision === "server") {
        const resolved = { ...existing, status: "incoming-selected" as const, updatedAt: now() };
        const tx = database.transaction("conflicts", "readwrite");
        tx.objectStore("conflicts").put(resolved);
        await done(tx);
        return resolved;
      }
      const cursor = await getCursor(existing.deviceId);
      const requestId = makeId();
      const change: SyncChange = { ...existing.localChange, changeId: makeId(), baseRevision: existing.serverRevision, changedAt: new Date(now()).toISOString() };
      const request = parseSyncRequest({ schema: SYNC_SCHEMA, clientId: existing.clientId, deviceId: existing.deviceId, requestId, cursor, changes: [change] });
      const json = JSON.stringify(request);
      const byteLength = new TextEncoder().encode(json).length;
      if (byteLength > MAX_IMPORTED_SYNC_BYTES) throw new Error("Resolved Sync draft is outside the local staging bounds.");
      const tx = database.transaction(["drafts", "conflicts"], "readwrite");
      const drafts = tx.objectStore("drafts");
      const conflicts = tx.objectStore("conflicts");
      let failure: Error | undefined;
      let updated: StagedConflict | undefined;
      const allRequest = drafts.getAll();
      allRequest.onsuccess = () => {
        const all = allRequest.result as DraftRecord[];
        const totalBytes = all.reduce((sum, item) => sum + safeDraft(item).byteLength, 0);
        if (all.length >= MAX_LOCAL_SYNC_DRAFTS || totalBytes + byteLength > MAX_LOCAL_SYNC_BYTES) {
          failure = new Error("Browser-local Sync staging is full. Export or discard an older draft first.");
          tx.abort();
          return;
        }
        drafts.add({ requestId, request, createdAt: now(), updatedAt: now(), byteLength } satisfies DraftRecord);
        updated = { ...existing, status: "local-resubmitted", updatedAt: now(), resolutionRequestId: requestId };
        conflicts.put(updated);
      };
      try { await done(tx); } catch (error) { throw failure ?? error; }
      const stagedDraft = await getDraft(requestId);
      if (!stagedDraft || !updated) throw new Error("Local conflict resolution was not staged.");
      return stagedDraft;
    },

    async storagePersistence(): Promise<"granted" | "denied" | "unsupported"> {
      if (typeof navigator === "undefined" || !navigator.storage?.persist) return "unsupported";
      return await navigator.storage.persist() ? "granted" : "denied";
    },

    close(): void {
      void dbPromise?.then((database) => database.close());
      dbPromise = undefined;
    },
  };
}
