import { useCallback, useEffect, useMemo, useState } from "react";
import { createLocalSyncJournal, MAX_IMPORTED_SYNC_BYTES, type StagedConflict, type StagedSyncDraft } from "../devices/localSyncJournal";
import { SYNC_SCHEMA } from "../devices/syncProtocol";

function displayTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
}

export function SyncStagingPanel() {
  const journal = useMemo(() => {
    try { return createLocalSyncJournal(); }
    catch { return null; }
  }, []);
  const [drafts, setDrafts] = useState<StagedSyncDraft[]>([]);
  const [conflicts, setConflicts] = useState<StagedConflict[]>([]);
  const [selectedDraft, setSelectedDraft] = useState<string | null>(null);
  const [notice, setNotice] = useState(journal ? "" : "This browser does not support IndexedDB staging.");
  const [storageStatus, setStorageStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!journal) return;
    try {
      const [nextDrafts, nextConflicts] = await Promise.all([journal.listDrafts(), journal.listConflicts()]);
      setDrafts(nextDrafts);
      setConflicts(nextConflicts);
      setSelectedDraft((current) => current && nextDrafts.some((draft) => draft.request.requestId === current) ? current : nextDrafts[0]?.request.requestId ?? null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Browser-local Sync drafts could not be read.");
    }
  }, [journal]);

  useEffect(() => {
    void refresh();
    return () => journal?.close();
  }, [journal, refresh]);

  async function stageFile(file: File | undefined) {
    if (!file || !journal) return;
    setBusy(true); setNotice("");
    try {
      if (file.size > MAX_IMPORTED_SYNC_BYTES) throw new Error("The Sync request file exceeds the 320 KiB import limit.");
      const value: unknown = JSON.parse(await file.text());
      const draft = await journal.stageRequest(value);
      setSelectedDraft(draft.request.requestId);
      setNotice(`Validated and saved ${draft.request.changes.length} changes in this browser. No device or server was contacted.`);
      await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "The Sync request could not be staged."); }
    finally { setBusy(false); }
  }

  async function stageSyntheticFixture() {
    if (!journal) return;
    setBusy(true); setNotice("");
    try {
      const id = crypto.randomUUID();
      const draft = await journal.stageRequest({
        schema: SYNC_SCHEMA, clientId: "synthetic-browser", deviceId: "synthetic-reader-fixture", requestId: id, cursor: null,
        changes: [
          { changeId: crypto.randomUUID(), kind: "reading.position", entityId: "synthetic-book-001", baseRevision: null, changedAt: new Date().toISOString(), payload: { currentPage: 12, totalPages: 180 } },
          { changeId: crypto.randomUUID(), kind: "reading.stats", entityId: "synthetic-day-2026-12-10", baseRevision: null, changedAt: new Date().toISOString(), payload: { secondsDelta: 300, sessionsDelta: 1 } },
        ],
      });
      setSelectedDraft(draft.request.requestId);
      setNotice("Synthetic fixture saved locally. It contains no real book or reader data.");
      await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "The synthetic fixture could not be staged."); }
    finally { setBusy(false); }
  }

  async function exportDraft(draft: StagedSyncDraft) {
    if (!journal) return;
    try {
      const content = await journal.exportRequest(draft.request.requestId);
      const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = `nooir-sync-${draft.request.requestId.replace(/[^a-zA-Z0-9._-]/g, "_")}.json`;
      document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setNotice("Validated Sync draft exported to your selected download location.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "The Sync draft could not be exported."); }
  }

  async function applyResponse(draft: StagedSyncDraft, file: File | undefined) {
    if (!file || !journal) return;
    setBusy(true); setNotice("");
    try {
      if (file.size > MAX_IMPORTED_SYNC_BYTES) throw new Error("The Sync response file exceeds the 320 KiB import limit.");
      const value: unknown = JSON.parse(await file.text());
      const result = await journal.applyResponse(draft.request.requestId, value);
      setNotice(result.replayed ? "This validated response was already applied." : `Response verified. ${result.response.acceptedChangeIds.length} changes acknowledged; conflicts are kept for review.`);
      await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "The Sync response could not be validated."); }
    finally { setBusy(false); }
  }

  async function resolveConflict(conflict: StagedConflict, decision: "local" | "server") {
    if (!journal) return;
    setBusy(true); setNotice("");
    try {
      const resolved = await journal.resolveConflict(conflict.conflictId, decision);
      setNotice(decision === "local"
        ? `Browser value staged against revision ${conflict.serverRevision}; export the new draft for manual handoff.`
        : "Incoming value retained as the selected local staging decision. It is not applied to the bookshelf automatically.");
      if ("request" in resolved) setSelectedDraft(resolved.request.requestId);
      await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "The local conflict decision could not be saved."); }
    finally { setBusy(false); }
  }

  async function discardDraft(draft: StagedSyncDraft) {
    if (!journal || !window.confirm("Discard this browser-local Sync draft? This does not change a reader or server.")) return;
    try { await journal.discardDraft(draft.request.requestId); setNotice("Browser-local Sync draft discarded."); await refresh(); }
    catch (error) { setNotice(error instanceof Error ? error.message : "The draft could not be discarded."); }
  }

  async function askPersistentStorage() {
    if (!journal) return;
    try {
      const result = await journal.storagePersistence();
      setStorageStatus(result === "granted" ? "The browser granted persistent storage." : result === "denied" ? "The browser may clear local drafts under storage pressure; export important drafts." : "This browser does not expose a persistent-storage request; export important drafts.");
    } catch { setStorageStatus("Persistent storage could not be confirmed; export important drafts."); }
  }

  async function clearResolvedConflicts() {
    if (!journal) return;
    try {
      const removed = await journal.clearResolvedConflicts();
      setNotice(`Removed ${removed} resolved conflict record${removed === 1 ? "" : "s"} from this browser.`);
      await refresh();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Resolved conflict history could not be cleared."); }
  }

  return <section className="sync-staging-panel" aria-label="Local Sync staging">
    <div className="device-security-note demo-banner"><strong>BROWSER-LOCAL STAGING · no reader or server connection</strong></div>
    <p className="quiet">Import and validate a versioned Sync file, keep drafts in this browser, export for manual handoff, then review a matching response. Drafts stay in IndexedDB and are not sent to Nooir or cached by the service worker. Reading data can be private and browser storage can still be cleared; export anything you need to keep.</p>
    <div className="sync-staging-actions">
      <label className="button button-secondary">Import Sync request JSON<input aria-label="Import Sync request JSON" type="file" accept="application/json,.json" disabled={!journal || busy} onChange={(event) => { void stageFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
      <button className="button button-secondary" type="button" disabled={!journal || busy} onClick={() => void stageSyntheticFixture()}>Stage synthetic fixture</button>
      <button className="button button-secondary" type="button" disabled={!journal} onClick={() => void askPersistentStorage()}>Ask browser to retain drafts</button>
    </div>
    {storageStatus && <p className="quiet" role="status">{storageStatus}</p>}
    <p className="quiet">Local queue limits: {drafts.length}/{50} drafts · {drafts.reduce((sum, draft) => sum + draft.byteLength, 0)} / 5 MiB · {conflicts.filter((conflict) => conflict.status === "open").length} unresolved conflicts.</p>

    {drafts.length === 0 ? <p className="empty-state">No staged Sync drafts. Import a versioned request file or create a synthetic fixture.</p> : <div className="sync-draft-list">
      {drafts.map((draft) => <article className="sync-draft-card" key={draft.request.requestId}>
        <div className="sync-draft-heading">
          <div><h4>{draft.request.requestId === selectedDraft ? "Selected staged request" : "Staged request"}</h4><p><code>{draft.request.requestId}</code></p></div>
          <span className="pill pill-muted">{draft.request.changes.length} changes</span>
        </div>
        <p className="quiet">Device reference <code>{draft.request.deviceId}</code> · cursor {draft.request.cursor ?? "initial"} · saved {displayTime(draft.updatedAt)}</p>
        <details><summary>Preview validated request</summary><pre className="sync-json-preview">{JSON.stringify(draft.request, null, 2)}</pre></details>
        <div className="sync-staging-actions">
          <button className="button button-secondary" type="button" onClick={() => void exportDraft(draft)}>Export request</button>
          <label className="button button-secondary">Import matching response<input aria-label={`Import response for ${draft.request.requestId}`} type="file" accept="application/json,.json" disabled={!journal || busy} onChange={(event) => { void applyResponse(draft, event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
          <button className="text-link" type="button" onClick={() => void discardDraft(draft)}>Discard draft</button>
        </div>
      </article>)}
    </div>}

    {conflicts.length > 0 && <section className="sync-conflict-list" aria-label="Sync conflicts">
      <h4>Conflict review</h4>
      {conflicts.some((conflict) => conflict.status !== "open") && <button className="text-link" type="button" disabled={busy} onClick={() => void clearResolvedConflicts()}>Clear resolved conflict history</button>}
      {conflicts.map((conflict) => <article className="sync-conflict-card" key={conflict.conflictId}>
        <div className="sync-draft-heading"><div><strong>{conflict.localChange.kind}</strong><p><code>{conflict.localChange.entityId}</code></p></div><span className="pill pill-muted">{conflict.status}</span></div>
        <p className="quiet">Server revision <code>{conflict.serverRevision}</code> · incoming response is staged, not applied.</p>
        <div className="sync-conflict-values"><div><strong>Browser draft</strong><pre className="sync-json-preview">{JSON.stringify(conflict.localChange.payload, null, 2)}</pre></div><div><strong>Incoming value</strong><pre className="sync-json-preview">{JSON.stringify(conflict.serverPayload, null, 2)}</pre></div></div>
        {conflict.status === "open" && <div className="sync-staging-actions">
          <button className="button button-secondary" type="button" disabled={busy} onClick={() => void resolveConflict(conflict, "local")}>Keep browser value and stage retry</button>
          <button className="button button-secondary" type="button" disabled={busy} onClick={() => void resolveConflict(conflict, "server")}>Select incoming value for local mapping</button>
        </div>}
        {conflict.resolutionRequestId && <p className="quiet">Retry draft: <code>{conflict.resolutionRequestId}</code></p>}
      </article>)}
    </section>}
    {notice && <p role="status" className="sync-staging-notice">{notice}</p>}
  </section>;
}
