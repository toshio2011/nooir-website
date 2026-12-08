import { useRef, useState } from "react";
import { fetchVerifiedDownload, saveVerifiedDownload, type VerifiedDownloadDescriptor } from "../resources/verifiedDownload";

type DownloadStatus = { state: "downloading"; loaded: number; total: number } |
  { state: "complete" | "cancelled" | "error"; message: string };

export default function VerifiedResourceDownload({ descriptor, label }: { descriptor: VerifiedDownloadDescriptor; label: string }) {
  const [status, setStatus] = useState<DownloadStatus | null>(null);
  const controller = useRef<AbortController | null>(null);
  const base = new URL(import.meta.env.BASE_URL, globalThis.location.origin);

  async function start() {
    const abort = new AbortController();
    controller.current = abort;
    setStatus({ state: "downloading", loaded: 0, total: descriptor.bytes });
    try {
      const url = new URL(descriptor.url, base).toString();
      const bytes = await fetchVerifiedDownload({ ...descriptor, url }, {
        baseUrl: base.origin,
        signal: abort.signal,
        onProgress: ({ loaded, total }) => setStatus({ state: "downloading", loaded, total }),
      });
      saveVerifiedDownload(bytes, descriptor.filename, descriptor.mime);
      setStatus({ state: "complete", message: `${descriptor.filename} downloaded after size and SHA-256 verification.` });
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") {
        setStatus({ state: "cancelled", message: "Download cancelled. No file was saved." });
      } else {
        setStatus({ state: "error", message: reason instanceof Error ? reason.message : "Could not verify this resource download." });
      }
    } finally {
      if (controller.current === abort) controller.current = null;
    }
  }

  const busy = status?.state === "downloading";
  return <div className="resource-download-action">
    <button className="button button-secondary full-width" type="button" disabled={busy} onClick={() => void start()}>
      {busy ? "Downloading and verifying…" : label}
    </button>
    {busy && <>
      <progress aria-label={`${descriptor.filename} download progress`} max={status.total} value={status.loaded} />
      <button className="text-link" type="button" onClick={() => controller.current?.abort()}>Cancel download</button>
    </>}
    {status && !busy && <p className={`manual-verify-result ${status.state === "complete" ? "is-valid" : status.state === "error" ? "is-warn" : ""}`} role="status">{status.state === "error" && <><strong>Download not saved. </strong></>}{status.message}</p>}
  </div>;
}
