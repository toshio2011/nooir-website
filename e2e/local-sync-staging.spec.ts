import { expect, test } from "@playwright/test";

test.describe("local-first Sync staging", () => {
  test("exposes the manual-handoff staging workflow inside the simulated companion", async ({ page }) => {
    await page.goto("/");
    await page.locator("#devices").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
    await page.getByRole("tab", { name: "Sync staging" }).click();
    await expect(page.getByText(/BROWSER-LOCAL STAGING/)).toBeVisible();
    await page.getByRole("button", { name: "Stage synthetic fixture" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Synthetic fixture saved locally" })).toBeVisible();
    await expect(page.getByText(/No reader or server was contacted|not sent to Nooir/i)).toBeVisible();
  });

  test("stores a validated request in IndexedDB and recovers it after reload", async ({ page }) => {
    await page.goto("/");
    const databaseName = await page.evaluate(() => `sync-test-${crypto.randomUUID()}`);
    const staged = await page.evaluate(async (name) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name, now: () => 1_800_000_000_000 });
      const request = {
        schema: "nooir-sync/1", clientId: "synthetic-browser", deviceId: "synthetic-reader", requestId: "request-reload",
        cursor: null, changes: [{ changeId: "change-1", kind: "reading.position", entityId: "book-fixture", baseRevision: null,
          changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 18 } }],
      };
      const record = await journal.stageRequest(request);
      const exported = await journal.exportRequest(request.requestId);
      journal.close();
      return { requestId: record.request.requestId, byteLength: record.byteLength, exported: JSON.parse(exported) };
    }, databaseName);
    expect(staged).toMatchObject({ requestId: "request-reload", exported: { deviceId: "synthetic-reader", changes: [{ payload: { currentPage: 18 } }] } });

    await page.reload();
    const recovered = await page.evaluate(async (name) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      const drafts = await journal.listDrafts();
      const exported = await journal.exportRequest("request-reload");
      journal.close();
      return { count: drafts.length, request: JSON.parse(exported) };
    }, databaseName);
    expect(recovered).toMatchObject({ count: 1, request: { requestId: "request-reload", changes: [{ payload: { currentPage: 18 } }] } });
  });

  test("canonicalizes object key order for durable request-idempotency checks", async ({ page }) => {
    await page.goto("/");
    const databaseName = await page.evaluate(() => `sync-canonical-${crypto.randomUUID()}`);
    const result = await page.evaluate(async (name) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name, now: () => 1_800_000_000_000 });
      const base = {
        schema: "nooir-sync/1", clientId: "synthetic-browser", deviceId: "synthetic-reader", requestId: "stable-request-id",
        cursor: null, changes: [{ changeId: "stable-change-id", kind: "annotation", entityId: "book-fixture", baseRevision: null,
          changedAt: "2026-12-10T12:00:00.000Z", payload: { locator: "epubcfi(/6/4)", text: "A note", color: "yellow" } }],
      };
      const first = await journal.stageRequest(base);
      const reordered = structuredClone(base);
      reordered.changes[0]!.payload = { color: "yellow", text: "A note", locator: "epubcfi(/6/4)" };
      const replay = await journal.stageRequest(reordered);
      const changed = structuredClone(reordered);
      changed.changes[0]!.payload.text = "Different note";
      let changedContentRejected = false;
      try { await journal.stageRequest(changed); } catch (error) { changedContentRejected = error instanceof Error && error.message.includes("different content"); }
      const count = (await journal.listDrafts()).length;
      journal.close();
      return { first: first.byteLength, replay: replay.byteLength, changedContentRejected, count };
    }, databaseName);
    expect(result).toEqual({ first: result.first, replay: result.first, changedContentRejected: true, count: 1 });
  });

  test("commits acknowledgments and cursors atomically, retains conflicts, and persists explicit resolution", async ({ page }) => {
    await page.goto("/");
    const databaseName = await page.evaluate(() => `sync-test-${crypto.randomUUID()}`);
    const result = await page.evaluate(async (name) => {
      let id = 0;
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name, now: () => 1_800_000_000_000, makeId: () => `generated-${++id}` });
      const request = {
        schema: "nooir-sync/1", clientId: "synthetic-browser", deviceId: "synthetic-reader", requestId: "request-conflict",
        cursor: null, changes: [
          { changeId: "local-position", kind: "reading.position", entityId: "book-1", baseRevision: "rev-1", changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 24 } },
          { changeId: "local-note", kind: "annotation", entityId: "note-1", baseRevision: "rev-2", changedAt: "2026-12-10T12:00:00.000Z", payload: { text: "Private synthetic note" } },
        ],
      };
      await journal.stageRequest(request);
      const response = {
        schema: "nooir-sync/1", requestId: request.requestId, acceptedChangeIds: [], nextCursor: "cursor-9",
        conflicts: [
          { changeId: "local-position", serverRevision: "remote-5", serverPayload: { currentPage: 29 } },
          { changeId: "local-note", serverRevision: "remote-6", serverPayload: { text: "Remote synthetic note" } },
        ],
      };
      const committed = await journal.applyResponse(request.requestId, response);
      const reorderedResponse = structuredClone(response);
      reorderedResponse.conflicts = reorderedResponse.conflicts.map((conflict) => ({
        serverPayload: conflict.serverPayload, serverRevision: conflict.serverRevision, changeId: conflict.changeId,
      }));
      const duplicate = await journal.applyResponse(request.requestId, {
        conflicts: reorderedResponse.conflicts, nextCursor: reorderedResponse.nextCursor,
        acceptedChangeIds: reorderedResponse.acceptedChangeIds, requestId: reorderedResponse.requestId, schema: reorderedResponse.schema,
      });
      const conflicts = await journal.listConflicts();
      const keepLocal = await journal.resolveConflict("request-conflict:local-position", "local");
      const useRemote = await journal.resolveConflict("request-conflict:local-note", "server");
      const cursor = await journal.getCursor("synthetic-reader");
      const pending = await journal.listDrafts();
      journal.close();
      return { committed: committed.replayed, duplicate: duplicate.replayed, conflicts: conflicts.length, keepLocal, useRemote, cursor, pending };
    }, databaseName);
    expect(result.committed).toBe(false);
    expect(result.duplicate).toBe(true);
    expect(result.conflicts).toBe(2);
    expect(result.keepLocal).toMatchObject({ request: { changes: [{ baseRevision: "remote-5", payload: { currentPage: 24 } }] } });
    expect(result.useRemote).toMatchObject({ status: "incoming-selected", serverPayload: { text: "Remote synthetic note" } });
    expect(result.cursor).toBe("cursor-9");
    expect(result.pending).toHaveLength(1);

    await page.reload();
    const afterReload = await page.evaluate(async (name) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      const drafts = await journal.listDrafts();
      const conflicts = await journal.listConflicts();
      const cursor = await journal.getCursor("synthetic-reader");
      journal.close();
      return { drafts, conflictStatuses: conflicts.map((item: { status: string }) => item.status), cursor };
    }, databaseName);
    expect(afterReload.cursor).toBe("cursor-9");
    expect(afterReload.drafts[0]?.request.changes[0]).toMatchObject({ baseRevision: "remote-5", payload: { currentPage: 24 } });
    expect(afterReload.conflictStatuses.sort()).toEqual(["incoming-selected", "local-resubmitted"]);
  });

  test("does not advance a cursor or discard a staged request for an invalid response", async ({ page }) => {
    await page.goto("/");
    const databaseName = await page.evaluate(() => `sync-test-${crypto.randomUUID()}`);
    const result = await page.evaluate(async (name) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      const request = { schema: "nooir-sync/1", clientId: "synthetic-browser", deviceId: "synthetic-reader", requestId: "request-invalid", cursor: null,
        changes: [{ changeId: "delta-1", kind: "reading.position", entityId: "book-1", baseRevision: null, changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 1 } }] };
      await journal.stageRequest(request);
      let message = "";
      try { await journal.applyResponse(request.requestId, { schema: "nooir-sync/1", requestId: request.requestId, acceptedChangeIds: ["unknown"], conflicts: [], nextCursor: "bad-cursor" }); }
      catch (error) { message = error instanceof Error ? error.message : String(error); }
      const output = { message, count: (await journal.listDrafts()).length, cursor: await journal.getCursor("synthetic-reader") };
      journal.close();
      return output;
    }, databaseName);
    expect(result.message).toContain("unknown or duplicate");
    expect(result).toMatchObject({ count: 1, cursor: null });
  });

  test("rejects a delayed response whose base cursor is no longer current", async ({ page }) => {
    await page.goto("/");
    const databaseName = await page.evaluate(() => `sync-test-${crypto.randomUUID()}`);
    const result = await page.evaluate(async (name) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      const request = (requestId: string, changeId: string) => ({ schema: "nooir-sync/1", clientId: "synthetic-browser", deviceId: "synthetic-reader", requestId, cursor: null,
        changes: [{ changeId, kind: "reading.position", entityId: "book-1", baseRevision: null, changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 1 } }] });
      await journal.stageRequest(request("first", "change-first"));
      await journal.stageRequest(request("delayed", "change-delayed"));
      const response = (requestId: string, cursor: string) => ({ schema: "nooir-sync/1", requestId, acceptedChangeIds: [requestId === "first" ? "change-first" : "change-delayed"], conflicts: [], nextCursor: cursor });
      await journal.applyResponse("first", response("first", "cursor-1"));
      let message = "";
      try { await journal.applyResponse("delayed", response("delayed", "stale-cursor")); }
      catch (error) { message = error instanceof Error ? error.message : String(error); }
      const state = { message, cursor: await journal.getCursor("synthetic-reader"), drafts: (await journal.listDrafts()).map((draft) => draft.request.requestId) };
      journal.close();
      return state;
    }, databaseName);
    expect(result.message).toContain("response is stale");
    expect(result.cursor).toBe("cursor-1");
    expect(result.drafts).toEqual(["delayed"]);
  });

  test("serializes concurrent tabs against the durable shared cursor", async ({ page }) => {
    await page.goto("/");
    const secondTab = await page.context().newPage();
    await secondTab.goto("/");
    const databaseName = await page.evaluate(() => `sync-test-${crypto.randomUUID()}`);
    const request = (requestId: string, changeId: string) => ({ schema: "nooir-sync/1", clientId: "synthetic-browser", deviceId: "shared-reader", requestId, cursor: null,
      changes: [{ changeId, kind: "reading.position", entityId: "book-1", baseRevision: null, changedAt: "2026-12-10T12:00:00.000Z", payload: { currentPage: 1 } }] });
    const stage = async (target: typeof page, requestId: string, changeId: string) => target.evaluate(async ({ name, raw }) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      await journal.stageRequest(raw);
      journal.close();
    }, { name: databaseName, raw: request(requestId, changeId) });
    await stage(page, "tab-a", "change-a");
    await stage(secondTab, "tab-b", "change-b");
    await page.evaluate(async ({ name }) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      await journal.applyResponse("tab-a", { schema: "nooir-sync/1", requestId: "tab-a", acceptedChangeIds: ["change-a"], conflicts: [], nextCursor: "cursor-after-tab-a" });
      journal.close();
    }, { name: databaseName });
    const result = await secondTab.evaluate(async ({ name }) => {
      const loadSourceModule = (specifier: string) => import(specifier);
      const { createLocalSyncJournal } = await loadSourceModule("/src/devices/localSyncJournal.ts") as typeof import("../src/devices/localSyncJournal");
      const journal = createLocalSyncJournal({ databaseName: name });
      let message = "";
      try { await journal.applyResponse("tab-b", { schema: "nooir-sync/1", requestId: "tab-b", acceptedChangeIds: ["change-b"], conflicts: [], nextCursor: "stale-tab-cursor" }); }
      catch (error) { message = error instanceof Error ? error.message : String(error); }
      const state = { message, cursor: await journal.getCursor("shared-reader"), drafts: (await journal.listDrafts()).map((draft) => draft.request.requestId) };
      journal.close();
      return state;
    }, { name: databaseName });
    await secondTab.close();
    expect(result.message).toContain("response is stale");
    expect(result.cursor).toBe("cursor-after-tab-a");
    expect(result.drafts).toEqual(["tab-b"]);
  });
});
