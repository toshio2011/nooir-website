import { useEffect, useRef, useState } from "react";
import { inspectBackupContainer, type InspectedBackup } from "../installer/backupContainer";

type Progress = { completedBytes: number; totalBytes: number; verifiedChunks: number; totalChunks: number };

function readableSize(bytes: number | null): string {
  return bytes === null ? "Unknown" : `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export default function BackupInspector() {
  const [inspection, setInspection] = useState<InspectedBackup | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => {
    controller.current?.abort();
    controller.current = null;
  }, []);

  async function verify(file: File | undefined) {
    controller.current?.abort();
    setInspection(null);
    setProgress(null);
    setMessage("");
    if (!file) return;

    const active = new AbortController();
    controller.current = active;
    setBusy(true);
    setMessage(`Checking ${file.name} locally…`);
    let lastUpdate = 0;
    try {
      const result = await inspectBackupContainer(file, globalThis.crypto, {
        signal: active.signal,
        onProgress: (current) => {
          if (current.completedBytes === current.totalBytes || current.completedBytes - lastUpdate >= 1024 * 1024) {
            lastUpdate = current.completedBytes;
            setProgress(current);
          }
        },
      });
      if (active.signal.aborted) return;
      setInspection(result);
      setMessage("Backup integrity verified in this browser tab.");
    } catch (error) {
      if (controller.current === active) {
        setMessage(active.signal.aborted ? "Verification canceled; no result was accepted." : error instanceof Error ? error.message : "Could not verify this backup.");
      }
    } finally {
      if (controller.current === active) {
        controller.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section className="backup-inspector" aria-labelledby="backup-inspector-title">
      <div className="backup-inspector-heading">
        <span className="panel-index" aria-hidden="true">C</span>
        <div>
          <h3 id="backup-inspector-title">Inspect a local backup</h3>
          <p>Verify the container manifest and payload hashes in this browser. The file is not uploaded.</p>
        </div>
      </div>
      <label className="button button-secondary file-button full-width">
        Choose backup file
        <input
          id="backup-container"
          type="file"
          accept=".nooirbk,application/octet-stream"
          onChange={(event) => { void verify(event.target.files?.[0]); event.currentTarget.value = ""; }}
        />
      </label>
      {busy && <div className="backup-verification-progress" role="status" aria-live="polite">
        <span>{progress ? `Verified ${progress.verifiedChunks} of ${progress.totalChunks} chunks` : "Checking manifest…"}</span>
        {progress && <progress aria-label="Backup verification progress" max={progress.totalBytes} value={progress.completedBytes} />}
        <button className="button button-secondary" type="button" onClick={() => controller.current?.abort()}>Cancel verification</button>
      </div>}
      {message && <p className={inspection ? "backup-verification-status is-valid" : "backup-verification-status"} role="status">{message}</p>}
      {inspection && <div className="backup-inspection-result" aria-label="Verified backup details">
        <strong>Integrity only · unauthenticated · not restorable</strong>
        <dl>
          <div><dt>Backup type</dt><dd>{inspection.manifest.kind}</dd></div>
          <div><dt>Created</dt><dd>{new Date(inspection.manifest.createdAt).toLocaleString()}</dd></div>
          <div><dt>Device / layout</dt><dd>{inspection.manifest.device.modelId} · {inspection.manifest.device.layoutId}</dd></div>
          <div><dt>Board revision</dt><dd>{inspection.manifest.device.boardRevision ?? "Unknown"}</dd></div>
          <div><dt>Firmware</dt><dd>{inspection.manifest.device.firmwareIdentity ?? "Unknown"}</dd></div>
          <div><dt>Flash size</dt><dd>{readableSize(inspection.manifest.device.flashSizeBytes)}</dd></div>
          <div><dt>Payload verified</dt><dd>{readableSize(inspection.payloadBytesVerified)} · {inspection.verifiedChunks} chunks</dd></div>
        </dl>
        <p>This proves the file matches its own checksums, not who created it or whether it can be safely restored.</p>
      </div>}
      <p className="backup-inspector-warning">Backups may contain credentials or private device data. Keep the file local and review it before sharing.</p>
    </section>
  );
}
