import { useEffect, useRef, useState } from "react";
import type { DeviceId } from "../deviceCatalog";
import type { GrayMode, XtcFormat, XtcInspection } from "../tools/xtc";
import WebBookConverter from "./WebBookConverter";

type QueueState = "Queued" | "Working" | "Downloaded" | "Error" | "Cancelled";
type QueueItem = { id: string; file: File; state: QueueState; progress: number; message?: string };
type Preview = { width: number; height: number; pixels: ArrayBuffer };
type ConversionDetails = { format?: string; pageCount?: number; width?: number; height?: number; previews?: Preview[]; originalPreview?: ArrayBuffer };
type CompletedPreview = { name: string; format: XtcFormat; pages: Preview[]; width: number; height: number; sourceUrl: string };
type WorkerResult = { type: "progress"; value: number; message: string } | { type: "result"; name: string; mime: string; bytes: ArrayBuffer; details: unknown } | { type: "error"; message: string };
type RenderPrefs = { dither: boolean; renderAlgorithm: GrayMode };

function readRenderPrefs(): RenderPrefs {
  try {
    const value = JSON.parse(localStorage.getItem("nooir-render-settings-v1") || "null") as Partial<RenderPrefs> | null;
    const modes: GrayMode[] = ["LEGACY", "FLOYD_STEINBERG", "ATKINSON", "BAYER_8X8", "THRESHOLD"];
    return { dither: value?.dither !== false, renderAlgorithm: modes.includes(value?.renderAlgorithm as GrayMode) ? value!.renderAlgorithm! : "LEGACY" };
  } catch { return { dither: true, renderAlgorithm: "LEGACY" }; }
}

const deviceLabels: Record<DeviceId, string> = {
  x3: "XTEINK X3 · 528 × 792",
  x4: "Original XTEINK X4 · 480 × 800",
  x4pro: "XTEINK X4 Pro · 480 × 800",
  x4classic: "XTEINK X4 Classic · stock EPUB profile",
  picco: "BOOX Picco · stock EPUB profile",
};
const formats = [
  ["XTC", "XTC · crisp black & white"],
  ["XTCH", "XTCH · 4 gray levels"],
  ["EPUB2", "EPUB 2 · classic reader"],
  ["EPUB3", "EPUB 3 · modern reader"],
  ["CBZ", "CBZ · image archive"],
  ["COMPRESS", "Compression only · preserve archive files"],
] as const;

function formatsFor(device: DeviceId) {
  const compression = formats.find(([value]) => value === "COMPRESS")!;
  if (device === "x4classic" || device === "picco") return [formats[2]!, formats[3]!, compression];
  if (device === "x4pro") return [formats[0]!, formats[1]!, formats[2]!, formats[3]!, formats[4]!, compression];
  return [...formats];
}

function PixelPreview({ width, height, pixels, format, title, pixelsAreGrayscale = false }: { width: number; height: number; pixels: ArrayBuffer; format: XtcFormat; title: string; pixelsAreGrayscale?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levels = new Uint8Array(pixels);
  const max = format === "XTC" ? 1 : 3;
  const image = new ImageData(width, height);
  for (let i = 0; i < levels.length; i++) {
    const value = pixelsAreGrayscale ? levels[i]! : Math.round(levels[i]! * 255 / max), p = i * 4;
    image.data[p] = value; image.data[p + 1] = value; image.data[p + 2] = value; image.data[p + 3] = 255;
  }
  const draw = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    context?.putImageData(image, 0, 0);
  };
  return <figure className="book-preview"><canvas ref={draw} aria-label={title} /><figcaption>{title}</figcaption></figure>;
}

export default function BookTools() {
  const [tab, setTab] = useState<"convert" | "queue" | "inspect" | "web">("convert");
  const [device, setDevice] = useState<DeviceId>("x4");
  const [format, setFormat] = useState<string>("XTCH");
  const [title, setTitle] = useState("");
  const [renderPrefs] = useState(readRenderPrefs);
  const [dither, setDither] = useState(renderPrefs.dither);
  const [renderAlgorithm, setRenderAlgorithm] = useState<GrayMode>(renderPrefs.renderAlgorithm);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const settleWorkerRef = useRef<(() => void) | null>(null);
  const runIdRef = useRef(0);
  const [inspection, setInspection] = useState<XtcInspection | null>(null);
  const [completedPreview, setCompletedPreview] = useState<CompletedPreview | null>(null);
  const [inspectName, setInspectName] = useState("");
  const [inspectError, setInspectError] = useState("");
  const [inspectBusy, setInspectBusy] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    try { localStorage.setItem("nooir-render-settings-v1", JSON.stringify({ dither, renderAlgorithm } satisfies RenderPrefs)); }
    catch { /* Private browsing may disable local settings persistence. */ }
  }, [dither, renderAlgorithm]);

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const picked = Array.from(list).filter((file) => /\.(pdf|epub|cbz|zip|png|jpe?g|webp|gif|bmp)$/i.test(file.name));
    if (picked.length !== list.length) {
      setQueue((old) => [...old, { id: crypto.randomUUID(), file: new File([], "unsupported"), state: "Error", progress: 0, message: "Skipped unsupported input. Text-heavy EPUB import is still in development." }]);
    }
    setQueue((old) => [...old, ...picked.map((file) => ({ id: crypto.randomUUID(), file, state: "Queued" as const, progress: 0 }))]);
  }

  async function runItem(item: QueueItem): Promise<void> {
    setActiveId(item.id);
    setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Working", progress: 0 } : entry));
    const worker = new Worker(new URL("../tools/conversionWorker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    let finishThisWorker: (() => void) | null = null;
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        worker.terminate();
        resolve();
      };
      finishThisWorker = finish;
      settleWorkerRef.current = finish;
      worker.addEventListener("message", (event: MessageEvent<WorkerResult & { id: string }>) => {
        const result = event.data;
        if (result.type === "progress") {
          setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, progress: result.value, message: result.message } : entry));
        } else if (result.type === "error") {
          setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Error", message: result.message, progress: 0 } : entry));
          finish();
        } else if (result.type === "result") {
          const blob = new Blob([result.bytes], { type: result.mime || "application/octet-stream" });
          const href = URL.createObjectURL(blob), anchor = document.createElement("a");
          anchor.href = href; anchor.download = result.name; document.body.append(anchor); anchor.click(); anchor.remove();
          window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
          const details = result.details as ConversionDetails;
          if (details.previews?.length && details.width && details.height && details.originalPreview) {
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            const sourceUrl = URL.createObjectURL(new Blob([details.originalPreview], { type: "image/png" }));
            previewUrlRef.current = sourceUrl;
            setCompletedPreview({
              name: result.name,
              format: details.format === "XTC" ? "XTC" : "XTCH",
              pages: details.previews,
              width: details.width,
              height: details.height,
              sourceUrl,
            });
          }
          setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Downloaded", progress: 1, message: details.pageCount ? details.pageCount + " pages · saved " + result.name : "Saved " + result.name } : entry));
          finish();
        }
      });
      worker.addEventListener("error", () => {
        setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Error", message: "Conversion worker stopped unexpectedly." } : entry));
        finish();
      });
      worker.postMessage({ id: item.id, action: "convert", file: item.file, device, format, title: title || item.file.name.replace(/\.[^.]+$/, ""), dither, renderAlgorithm });
    });
    if (settleWorkerRef.current === finishThisWorker) settleWorkerRef.current = null;
    if (workerRef.current === worker) {
      workerRef.current = null;
      setActiveId(null);
    }
  }

  async function processQueue() {
    if (busy) return;
    const runId = ++runIdRef.current;
    setBusy(true);
    const pending = queue.filter((item) => item.state === "Queued");
    for (const item of pending) {
      if (runId !== runIdRef.current) break;
      await runItem(item);
      if (runId !== runIdRef.current) break;
    }
    if (runId !== runIdRef.current) return;
    setBusy(false);
  }

  function cancel() {
    runIdRef.current++;
    if (activeId) setQueue((old) => old.map((entry) => entry.id === activeId ? { ...entry, state: "Cancelled", message: "Cancelled. Any partial output was discarded." } : entry));
    settleWorkerRef.current?.(); settleWorkerRef.current = null;
    workerRef.current?.terminate(); workerRef.current = null; setActiveId(null); setBusy(false);
  }

  function inspectFile(file?: File) {
    if (!file) return;
    setInspectBusy(true); setInspectError(""); setInspection(null); setInspectName(file.name);
    const worker = new Worker(new URL("../tools/conversionWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<{ type: string; name?: string; bytes?: ArrayBuffer; details?: unknown; message?: string }>) => {
      const result = event.data;
      if (result.type === "result") setInspection(result.details as XtcInspection);
      else if (result.type === "error") setInspectError(result.message || "File inspection failed.");
      setInspectBusy(false); worker.terminate();
    };
    worker.onerror = () => { setInspectError("Inspector worker stopped unexpectedly."); setInspectBusy(false); worker.terminate(); };
    worker.postMessage({ id: crypto.randomUUID(), action: "inspect", file });
  }

  const queuedCount = queue.filter((item) => item.state === "Queued").length;
  return (
    <div className="book-tools-shell">
      <div className="tools-tabs" role="tablist" aria-label="Nooir Tools">
        <button type="button" role="tab" aria-selected={tab === "convert"} className={"tools-tab " + (tab === "convert" ? "is-active" : "")} onClick={() => setTab("convert")}>Universal Book Converter</button>
        <button type="button" role="tab" aria-selected={tab === "queue"} className={"tools-tab " + (tab === "queue" ? "is-active" : "")} onClick={() => setTab("queue")}>Activity Queue{queue.length > 0 ? " · " + queue.length : ""}</button>
        <button type="button" role="tab" aria-selected={tab === "inspect"} className={"tools-tab " + (tab === "inspect" ? "is-active" : "")} onClick={() => setTab("inspect")}>Inspect XTC / XTCH</button>
        <button type="button" role="tab" aria-selected={tab === "web"} className={"tools-tab " + (tab === "web" ? "is-active" : "")} onClick={() => setTab("web")}>Web links / novels</button>
      </div>
      {tab === "convert" && <section className="tool-pane" aria-label="Universal Book Converter">
        <div className="tool-control-grid">
          <div>
            <label className="field-label" htmlFor="converter-device">Device profile</label>
            <select id="converter-device" value={device} onChange={(event) => { const value = event.target.value as DeviceId; setDevice(value); if (value === "x4classic" || value === "picco") setFormat("EPUB3"); else if (format === "EPUB2" || format === "EPUB3") setFormat("XTCH"); }}>
              {(Object.keys(deviceLabels) as DeviceId[]).map((id) => <option value={id} key={id}>{deviceLabels[id]}</option>)}
            </select>
            {(device === "x4pro" || device === "x4classic" || device === "picco") && <p className="field-hint">Experimental or stock-unverified profile. Exporting a file does not confirm reader compatibility; XTC/XTCH on X4 Pro needs compatible firmware.</p>}
          </div>
          <div>
            <label className="field-label" htmlFor="converter-format">Output format</label>
            <select id="converter-format" value={formatsFor(device).some(([value]) => value === format) ? format : "EPUB3"} onChange={(event) => setFormat(event.target.value)}>
              {formatsFor(device).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="converter-title">Book title</label>
            <input id="converter-title" type="text" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Use each filename by default" />
          </div>
          <div>
            <label className="field-label" htmlFor="converter-render-style">Rendering style · Nooir Hub</label>
            <select id="converter-render-style" value={renderAlgorithm} onChange={(event) => setRenderAlgorithm(event.target.value as GrayMode)}>
              <option value="LEGACY">Hub legacy · Floyd–Steinberg</option>
              <option value="FLOYD_STEINBERG">Floyd–Steinberg</option>
              <option value="ATKINSON">Atkinson</option>
              <option value="BAYER_8X8">Bayer 8 × 8</option>
              <option value="THRESHOLD">Threshold</option>
            </select>
          </div>
          <label className="tool-toggle"><input type="checkbox" checked={dither} disabled={renderAlgorithm !== "LEGACY"} onChange={(event) => setDither(event.target.checked)} /> Legacy dithering {renderAlgorithm === "LEGACY" ? (dither ? "· Floyd–Steinberg (Hub default)" : "· threshold") : "· used only by Hub legacy"}</label>
        </div>
        <div className="tool-file-actions">
          <label className="button button-secondary file-button">Add local books or images<input type="file" multiple accept=".pdf,.epub,.cbz,.zip,.png,.jpg,.jpeg,.webp,.gif,.bmp" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }} /></label>
          <span className="quiet">Files stay in this browser. No book content is sent to Nooir.</span>
        </div>
        <div className="notice notice-muted tool-honesty"><strong>Browser conversion prototype · Hub parity pending:</strong> PDF pages → XTC, XTCH, image EPUB 2/3 or CBZ; image-led EPUB → XTC/XTCH; CBZ / image ZIP and raster images → XTC, XTCH, EPUB 2, EPUB 3 or CBZ; ZIP compression-only. Reflowable text EPUBs are detected and rejected without losing text. Work stays on-device and is bounded to 128 MiB inputs, 256 MiB expanded/temp data, 300 output pages and 40 megapixels per conversion. Android parity is exact on the current synthetic raster and seven-frame panel fixtures. Panel options remain locked while Android's second-look recovery and broader settings/device fixtures are unverified; EPUB/PDF behavior and smart compression also remain prototypes.</div>
        <details className="tool-settings">
          <summary>More conversion settings · Nooir Hub reference</summary>
          <p className="quiet">Values below mirror Hub's raw new-profile defaults (Manga · Auto · whole page · 8% overlap · RTL · crop margins off · cover on · color off · Context Peek off · 50% minimum fill). The Kotlin/JS geometry and worker path have synthetic Android parity coverage, but settings stay read-only until the remaining recovery and multi-device goldens pass.</p>
          <div className="reference-settings">
            <label>Preset<select disabled defaultValue="manga"><option value="manga">Manga</option><option>Manhwa</option><option>Manhua</option></select></label>
            <label>Page layout<select disabled defaultValue="auto"><option value="auto">Auto</option><option>Paged</option><option>Webtoon</option></select></label>
            <label>Panel mode<select disabled defaultValue="off"><option value="off">Off · whole page</option><option>Row by Row</option><option>Panel by Panel</option></select></label>
            <label>Panel orientation<select disabled defaultValue="portrait"><option value="portrait">Portrait</option><option>Landscape</option><option>Auto Fit</option></select></label>
            <label>Overlap<select disabled defaultValue="8"><option value="0">0%</option><option value="8">8%</option></select></label>
            <label>Contrast<select disabled defaultValue="50"><option value="50">50 · neutral</option><option>55</option><option>60</option></select></label>
            <label>EPUB pages per XHTML<select disabled defaultValue="1"><option value="1">1 · Hub default</option><option value="0">Whole chapter</option></select></label>
            <label>Landscape rotation<select disabled defaultValue="clockwise"><option value="clockwise">Clockwise</option><option>Counterclockwise</option></select></label>
            <label className="reference-check"><input type="checkbox" disabled /> Crop white margins · off by default</label>
            <label className="reference-check"><input type="checkbox" disabled defaultChecked /> Split manga spreads · RTL reading order</label>
            <label className="reference-check"><input type="checkbox" disabled defaultChecked /> Enlarge oversized panels · minimum screen fill 50%</label>
            <label className="reference-check"><input type="checkbox" disabled /> Context Peek · 0%</label>
            <label className="reference-check"><input type="checkbox" disabled /> Show full page before panel splits</label>
            <label className="reference-check"><input type="checkbox" disabled defaultChecked /> Keep chapter opening page whole</label>
            <label className="reference-check"><input type="checkbox" disabled defaultChecked /> Include cover · EPUB color off</label>
            <label className="reference-check"><input type="checkbox" disabled /> Extended XTC metadata · off</label>
            <label className="reference-check"><input type="checkbox" disabled /> Panel diagnostics · off</label>
          </div>
        </details>
        {completedPreview && <section className="conversion-preview" aria-live="polite">
          <div className="tool-subhead"><h3>Source and converted preview</h3><span className="quiet">First {completedPreview.pages.length} converted pages · {completedPreview.name}</span></div>
          <div className="preview-comparison">
            <figure className="book-preview source-preview"><img src={completedPreview.sourceUrl} alt="Original source page, fitted to the selected device profile" /><figcaption>Original source page</figcaption></figure>
            <PixelPreview width={completedPreview.pages[0]!.width} height={completedPreview.pages[0]!.height} pixels={completedPreview.pages[0]!.pixels} format={completedPreview.format} title="Converted e-ink page" />
          </div>
          <p className="quiet">The source preview is fitted to the selected screen. The converted preview shows the actual quantized output. Additional output pages follow.</p>
          <div className="preview-grid">{completedPreview.pages.map((preview, index) => <PixelPreview key={index} width={preview.width} height={preview.height} pixels={preview.pixels} format={completedPreview.format} title={"Page " + (index + 1)} />)}</div>
        </section>}
        {queue.length > 0 && <div className="tool-queue-preview">
          <div className="tool-subhead"><strong>Activity Queue</strong><button type="button" className="text-link" onClick={() => setTab("queue")}>View queue</button></div>
          <ul>{queue.slice(-4).map((item) => <li key={item.id}><span>{item.file.name}</span><strong>{item.state}</strong></li>)}</ul>
        </div>}
        <div className="tool-actions">
          <button type="button" className="button button-primary" disabled={busy || queuedCount === 0} onClick={() => void processQueue()}>{busy ? "Processing queue…" : "Convert " + queuedCount + " queued " + (queuedCount === 1 ? "item" : "items")}</button>
          {busy && <button type="button" className="button button-secondary" onClick={cancel}>Cancel processing</button>}
          <button type="button" className="text-link" disabled={busy} onClick={() => setQueue([])}>Clear queue</button>
        </div>
      </section>}
      {tab === "queue" && <section className="tool-pane" aria-label="Activity Queue">
        <div className="tool-subhead"><h3>Activity Queue</h3><span className="quiet">Session-only · files process locally in order</span></div>
        {queue.length === 0 ? <p className="quiet">No jobs are queued. Add a local archive or image in Universal Book Converter.</p> : <ul className="activity-list">{queue.map((item) => <li key={item.id}>
          <div className="activity-line"><strong>{item.file.name}</strong><span>{item.state}</span></div>
          <progress max="1" value={item.progress} aria-label={item.file.name + " conversion progress"} />
          <small>{item.message || (item.state === "Queued" ? "Waiting for conversion." : item.state)}</small>
        </li>)}</ul>}
        <div className="tool-actions"><button className="button button-primary" type="button" disabled={busy || queuedCount === 0} onClick={() => void processQueue()}>Process queued jobs</button>{busy && <button className="button button-secondary" type="button" onClick={cancel}>Cancel processing</button>}</div>
      </section>}
      {tab === "inspect" && <section className="tool-pane" aria-label="Inspect XTC / XTCH output">
        <h3>Inspect a finished XTC / XTCH file</h3>
        <p className="quiet">Reads the exported binary index and every page payload, then decodes up to 6 page previews. No firmware or device connection is involved.</p>
        <label className="button button-secondary file-button">Choose .xtc or .xtch<input type="file" accept=".xtc,.xtch,application/octet-stream" onChange={(event) => { inspectFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
        {inspectBusy && <p role="status">Reading {inspectName}…</p>}
        {inspectError && <div className="notice notice-warn" role="alert">{inspectError}</div>}
        {inspection && <div className="inspection-card" aria-live="polite">
          <strong>{inspectName}</strong>
          <p>{inspection.format} · {inspection.pageCount} pages · {inspection.width} × {inspection.height}px{inspection.title ? " · “" + inspection.title + "”" : ""}</p>
          <div className="preview-grid">{inspection.thumbnails.map((preview, index) => { const copy = new Uint8Array(preview.pixels.length); copy.set(preview.pixels); return <PixelPreview key={index} width={preview.width} height={preview.height} pixels={copy.buffer} format={inspection.format} title={"Page " + (index + 1)} pixelsAreGrayscale />; })}</div>
        </div>}
      </section>}
      {tab === "web" && <WebBookConverter />}
    </div>
  );
}
