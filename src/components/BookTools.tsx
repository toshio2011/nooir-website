import { useEffect, useRef, useState, type CSSProperties } from "react";
import { deviceCanvasLabel, deviceProfiles, type DeviceId } from "../deviceCatalog";
import type { GrayMode, XtcFormat, XtcInspection } from "../tools/xtc";
import type { HubOrientation } from "../tools/hubGeometry";
import { getDemoReaderApi } from "../devices/mockReaderApi";
import { MockTransfers } from "../devices/MockCompanionPanels";
import WebBookConverter from "./WebBookConverter";

type QueueState = "Queued" | "Working" | "Ready" | "Downloaded" | "Shared" | "Error" | "Cancelled" | "Discarded";
type QueueItem = { id: string; file: File; state: QueueState; progress: number; message?: string; handoffNote?: string };
type Preview = { width: number; height: number; pixels: ArrayBuffer };
type ConversionDetails = { format?: string; pageCount?: number; width?: number; height?: number; previews?: Preview[]; originalPreview?: ArrayBuffer };
type CompletedPreview = { name: string; format: XtcFormat; pages: Preview[]; width: number; height: number; sourceUrl: string };
type LastExport = { queueId: string; blob: Blob; name: string; mime: string };
type WorkerResult = { type: "progress"; value: number; message: string } | { type: "result"; name: string; mime: string; bytes: ArrayBuffer; details: unknown } | { type: "error"; message: string };
type RenderPrefs = { dither: boolean; renderAlgorithm: GrayMode };
type PanelPrefs = {
  panelMode: "OFF" | "ROW_BY_ROW" | "PANEL_BY_PANEL";
  rightToLeft: boolean;
  epubDirectionMode: "AUTO" | "LTR" | "RTL";
  contextPeekPercent: 0 | 4;
  orientation: HubOrientation;
  showFullPageBeforeSplits: boolean;
  keepChapterFirstPageWhole: boolean;
  enlargeOversizedSplits: boolean;
  rowOverlapPercent: 0 | 8;
};
type WorkflowStep = "input" | "device" | "output" | "settings" | "preview" | "convert" | "queue";

function ManualHandoffInstructions() {
  return <div className="manual-handoff-note">
    <p><strong>Manual device handoff.</strong> Save the converted file, then open your reader’s built-in Files page and choose it there. This website does not upload files or perform remote installation.</p>
    <a className="text-link" href="#devices">Open saved reader pages</a>
  </div>;
}

const MAX_MOBILE_QUEUE_BYTES = 128 * 1024 * 1024;
const MAX_QUEUE_ITEMS = 12;
const workflowSteps: Array<{ id: WorkflowStep; label: string }> = [
  { id: "input", label: "Input" }, { id: "device", label: "Device" }, { id: "output", label: "Output" },
  { id: "settings", label: "Settings" }, { id: "preview", label: "Preview" }, { id: "convert", label: "Convert" }, { id: "queue", label: "Queue" },
];

function readRenderPrefs(): RenderPrefs {
  try {
    const value = JSON.parse(localStorage.getItem("nooir-render-settings-v1") || "null") as Partial<RenderPrefs> | null;
    const modes: GrayMode[] = ["LEGACY", "FLOYD_STEINBERG", "ATKINSON", "BAYER_8X8", "THRESHOLD"];
    return { dither: value?.dither !== false, renderAlgorithm: modes.includes(value?.renderAlgorithm as GrayMode) ? value!.renderAlgorithm! : "LEGACY" };
  } catch { return { dither: true, renderAlgorithm: "LEGACY" }; }
}

function readPanelPrefs(): PanelPrefs {
  const defaults: PanelPrefs = {
    panelMode: "OFF", rightToLeft: true, epubDirectionMode: "AUTO", contextPeekPercent: 0,
    orientation: "AUTO_FIT",
    showFullPageBeforeSplits: false, keepChapterFirstPageWhole: true, enlargeOversizedSplits: true,
    rowOverlapPercent: 8,
  };
  try {
    const value = JSON.parse(localStorage.getItem("nooir-panel-settings-v1") || "null") as Partial<PanelPrefs> | null;
    return {
      panelMode: value?.panelMode === "ROW_BY_ROW" || value?.panelMode === "PANEL_BY_PANEL" ? value.panelMode : "OFF",
      rightToLeft: value?.rightToLeft !== false,
      epubDirectionMode: value?.epubDirectionMode === "LTR" || value?.epubDirectionMode === "RTL" ? value.epubDirectionMode : "AUTO",
      contextPeekPercent: value?.contextPeekPercent === 4 ? 4 : 0,
      orientation: value?.orientation === "LANDSCAPE" || value?.orientation === "PORTRAIT" ? value.orientation : "AUTO_FIT",
      showFullPageBeforeSplits: value?.showFullPageBeforeSplits === true,
      keepChapterFirstPageWhole: value?.keepChapterFirstPageWhole !== false,
      enlargeOversizedSplits: value?.enlargeOversizedSplits !== false,
      rowOverlapPercent: value?.rowOverlapPercent === 0 ? 0 : 8,
    };
  } catch { return defaults; }
}

const deviceLabels = Object.fromEntries(deviceProfiles.map((profile) => [
  profile.id,
  `${profile.name} · ${deviceCanvasLabel(profile)}${profile.id === "x4classic" || profile.id === "picco" ? " · stock EPUB profile" : ""}`,
])) as Record<DeviceId, string>;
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

function PixelPreview({ width, height, pixels, format, title, pixelsAreGrayscale = false, className, style }: { width: number; height: number; pixels: ArrayBuffer; format: XtcFormat; title: string; pixelsAreGrayscale?: boolean; className?: string; style?: CSSProperties }) {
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
  return <figure className={"book-preview " + (className || "")}><canvas ref={draw} aria-label={title} style={style} /><figcaption>{title}</figcaption></figure>;
}

export default function BookTools() {
  const [tab, setTab] = useState<"convert" | "queue" | "inspect" | "web">("convert");
  const [device, setDevice] = useState<DeviceId>("x4");
  const [format, setFormat] = useState<string>("XTCH");
  const [pdfTextReflow, setPdfTextReflow] = useState(false);
  const [title, setTitle] = useState("");
  const [queueToDemoReader, setQueueToDemoReader] = useState(false);
  const [showDemoTransferQueue, setShowDemoTransferQueue] = useState(false);
  const [renderPrefs] = useState(readRenderPrefs);
  const [dither, setDither] = useState(renderPrefs.dither);
  const [renderAlgorithm, setRenderAlgorithm] = useState<GrayMode>(renderPrefs.renderAlgorithm);
  const experimentalRenderStyle = renderAlgorithm !== "LEGACY";
  const [panelPrefs, setPanelPrefs] = useState<PanelPrefs>(readPanelPrefs);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const settleWorkerRef = useRef<(() => void) | null>(null);
  const runIdRef = useRef(0);
  const [inspection, setInspection] = useState<XtcInspection | null>(null);
  const [completedPreview, setCompletedPreview] = useState<CompletedPreview | null>(null);
  const [lastExport, setLastExport] = useState<LastExport | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(0);
  const [previewKind, setPreviewKind] = useState<"converted" | "original">("converted");
  const [previewZoom, setPreviewZoom] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeMobileStep, setActiveMobileStep] = useState<WorkflowStep>("input");
  const [toolsInView, setToolsInView] = useState(false);
  const [inputMessage, setInputMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [isBackgrounded, setIsBackgrounded] = useState(false);
  const [inspectName, setInspectName] = useState("");
  const [inspectError, setInspectError] = useState("");
  const [inspectBusy, setInspectBusy] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const toolsShellRef = useRef<HTMLDivElement>(null);
  const settingsDialogRef = useRef<HTMLDialogElement>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => { if (document.hidden) setIsBackgrounded(true); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    const shell = toolsShellRef.current;
    if (!shell) return;
    if (typeof IntersectionObserver === "undefined") { setToolsInView(true); return; }
    let frame = 0;
    const updateViewport = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = shell.getBoundingClientRect();
        setToolsInView(rect.bottom > 0 && rect.top < window.innerHeight);
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      setToolsInView(Boolean(entry?.isIntersecting));
    }, { threshold: 0 });
    observer.observe(shell);
    window.addEventListener("scroll", updateViewport, { passive: true });
    window.addEventListener("resize", updateViewport);
    updateViewport();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const dialog = settingsDialogRef.current;
    if (!dialog) return;
    if (settingsOpen && !dialog.open) dialog.showModal();
    else if (!settingsOpen && dialog.open) dialog.close();
  }, [settingsOpen]);

  useEffect(() => {
    const dialog = previewDialogRef.current;
    if (!dialog) return;
    if (previewOpen && !dialog.open) dialog.showModal();
    else if (!previewOpen && dialog.open) dialog.close();
  }, [previewOpen]);

  useEffect(() => {
    try { localStorage.setItem("nooir-render-settings-v1", JSON.stringify({ dither, renderAlgorithm } satisfies RenderPrefs)); }
    catch { /* Private browsing may disable local settings persistence. */ }
  }, [dither, renderAlgorithm]);

  useEffect(() => {
    try { localStorage.setItem("nooir-panel-settings-v1", JSON.stringify(panelPrefs)); }
    catch { /* Private browsing may disable local settings persistence. */ }
  }, [panelPrefs]);

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    const selected = Array.from(list);
    const picked = selected.filter((file) => /\.(pdf|epub|cbz|zip|png|jpe?g|webp|gif|bmp)$/i.test(file.name));
    const unsupported = selected.length - picked.length;
    const messages = unsupported ? [`${unsupported} unsupported ${unsupported === 1 ? "file was" : "files were"} skipped. Use PDF, image-led EPUB, CBZ, ZIP, or a supported image. HEIC is not supported yet.`] : [];
    const mobile = window.matchMedia("(max-width: 700px)").matches;
    const maximumBytes = mobile ? MAX_MOBILE_QUEUE_BYTES : 512 * 1024 * 1024;
    let bytes = queue.reduce((sum, item) => sum + item.file.size, 0);
    let room = Math.max(0, MAX_QUEUE_ITEMS - queue.length);
    const accepted: QueueItem[] = [];
    let skippedLarge = 0, skippedCapacity = 0;
    for (const file of picked) {
      if (file.size > 128 * 1024 * 1024 || file.size + bytes > maximumBytes) { skippedLarge++; continue; }
      if (room <= 0) { skippedCapacity++; continue; }
      accepted.push({ id: crypto.randomUUID(), file, state: "Queued", progress: 0 });
      bytes += file.size; room--;
    }
    const limitText = mobile ? "the 128 MiB mobile queue budget" : "the 512 MiB session queue budget";
    if (skippedLarge) messages.push(`${skippedLarge} file(s) exceeded the 128 MiB per-file or ${limitText}.`);
    if (skippedCapacity) messages.push(`${skippedCapacity} file(s) exceeded the ${MAX_QUEUE_ITEMS}-item queue limit.`);
    setQueue((old) => [...old, ...accepted]);
    setInputMessage(messages.join(" "));
  }

  async function runItem(item: QueueItem): Promise<void> {
    setActiveId(item.id);
    setIsBackgrounded(false);
    setLastExport(null);
    setShareMessage("");
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = null; }
    setCompletedPreview(null);
    setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Working", progress: 0 } : entry));
    const worker = new Worker(new URL("../tools/conversionWorker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    let finishThisWorker: (() => void) | null = null;
    await new Promise<void>((resolve) => {
      let settled = false;
      const transferVerification = new AbortController();
      const finish = () => {
        if (settled) return;
        settled = true;
        transferVerification.abort();
        worker.terminate();
        resolve();
      };
      finishThisWorker = finish;
      settleWorkerRef.current = finish;
      worker.addEventListener("message", async (event: MessageEvent<WorkerResult & { id: string }>) => {
        const result = event.data;
        if (result.type === "progress") {
          setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, progress: result.value, message: result.message } : entry));
        } else if (result.type === "error") {
          setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Error", message: result.message, progress: 0 } : entry));
          finish();
        } else if (result.type === "result") {
          const blob = new Blob([result.bytes], { type: result.mime || "application/octet-stream" });
          const mobile = window.matchMedia("(max-width: 700px)").matches;
          if (!mobile) {
            const href = URL.createObjectURL(blob), anchor = document.createElement("a");
            anchor.href = href; anchor.download = result.name; document.body.append(anchor); anchor.click(); anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
          }
          const details = result.details as ConversionDetails;
          let transferNote = "";
          if (queueToDemoReader) {
            try {
              const transfer = await getDemoReaderApi().enqueueTransfer(result.name, result.bytes.byteLength, "/Books", blob, {
                signal: transferVerification.signal,
                onIntegrityProgress: (complete, total) => setQueue((old) => old.map((entry) => entry.id === item.id
                  ? { ...entry, progress: total ? complete / total : 1, message: "Computing local output's bounded SHA-256 chunk hashes…" }
                  : entry)),
              });
              if (settled) return;
              setShowDemoTransferQueue(true);
              const handoff = `computed ${transfer.integrity?.chunkHashes.length ?? 0} SHA-256 chunk hashes; metadata-only reader simulation`;
              transferNote = ` · ${handoff}`;
              setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, handoffNote: handoff } : entry));
            } catch (error) {
              if (settled) return;
              transferNote = ` · simulation queue: ${error instanceof Error ? error.message : "could not add item"}`;
            }
          }
          if (mobile) setLastExport({ queueId: item.id, blob, name: result.name, mime: result.mime || "application/octet-stream" });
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
          const state: QueueState = mobile ? "Ready" : "Downloaded";
          const outcome = (mobile ? `Converted · ready to save ${result.name}` : `Saved ${result.name}`) + transferNote;
          setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state, progress: 1, message: details.pageCount ? `${details.pageCount} pages · ${outcome}` : outcome } : entry));
          setIsBackgrounded(false);
          finish();
        }
      });
      worker.addEventListener("error", () => {
        setQueue((old) => old.map((entry) => entry.id === item.id ? { ...entry, state: "Error", message: "Conversion worker stopped unexpectedly." } : entry));
        finish();
      });
      worker.postMessage({
        id: item.id, action: "convert", file: item.file, device, format,
        title, dither, renderAlgorithm, pdfTextReflow,
        epubDirectionMode: panelPrefs.epubDirectionMode,
        manga: {
          layout: panelPrefs.panelMode === "OFF" ? "AUTO" : "PAGED",
          cropWhiteMargins: false,
          splitSpreads: panelPrefs.panelMode === "OFF",
          rightToLeft: panelPrefs.rightToLeft,
          orientation: panelPrefs.orientation,
          overlapPercent: panelPrefs.panelMode === "PANEL_BY_PANEL" ? 0 : panelPrefs.rowOverlapPercent,
          panelMode: panelPrefs.panelMode,
          showFullPageBeforeSplits: panelPrefs.showFullPageBeforeSplits,
          contextPeekPercent: panelPrefs.contextPeekPercent,
          enlargeOversizedSplits: panelPrefs.enlargeOversizedSplits,
          minimumScreenFillPercent: 50,
          keepChapterFirstPageWhole: panelPrefs.keepChapterFirstPageWhole,
        },
      });
    });
    if (settleWorkerRef.current === finishThisWorker) settleWorkerRef.current = null;
    if (workerRef.current === worker) {
      workerRef.current = null;
      setActiveId(null);
    }
  }

  function retryConversion(itemId: string) {
    if (busy) return;
    const retryQueue = queue.map((item) => item.id === itemId
      ? { ...item, state: "Queued" as const, progress: 0, message: "Retrying from the original local file." }
      : item);
    setQueue(retryQueue);
    void processQueue(retryQueue);
  }

  function discardLastExport() {
    if (!lastExport) return;
    const discarded = lastExport;
    setQueue((old) => old.map((item) => item.id === discarded.queueId
      ? { ...item, state: "Discarded", progress: 0, message: `Discarded ${discarded.name}; temporary output released.` }
      : item));
    setLastExport(null);
    setShareMessage("Export released from temporary memory.");
  }

  async function processQueue(items: QueueItem[] = queue) {
    if (busy) return;
    const runId = ++runIdRef.current;
    setBusy(true);
    const pending = items.filter((item) => item.state === "Queued");
    for (const item of pending) {
      if (runId !== runIdRef.current) break;
      await runItem(item);
      // A mobile browser may suspend between jobs and has less headroom for
      // multiple generated archives. Let the user save/share each result first.
      if (window.matchMedia("(max-width: 700px)").matches) break;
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
    setIsBackgrounded(false);
  }

  function saveLastExport() {
    if (!lastExport) return;
    const href = URL.createObjectURL(lastExport.blob), anchor = document.createElement("a");
    anchor.href = href; anchor.download = lastExport.name; document.body.append(anchor); anchor.click(); anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
    setQueue((old) => old.map((item) => item.id === lastExport.queueId
      ? { ...item, state: "Downloaded", message: `Saved ${lastExport.name}${item.handoffNote ? ` · ${item.handoffNote}` : ""}` }
      : item));
    setShareMessage("The converted file is ready in your downloads.");
    setLastExport(null);
  }

  async function shareLastExport() {
    if (!lastExport) return;
    const file = new File([lastExport.blob], lastExport.name, { type: lastExport.mime });
    if (!navigator.share || !navigator.canShare?.({ files: [file] })) {
      setShareMessage("File sharing is not available in this browser. Use Save converted file instead.");
      return;
    }
    try {
      await navigator.share({ files: [file], title: lastExport.name });
      setQueue((old) => old.map((item) => item.id === lastExport.queueId ? { ...item, state: "Shared", message: `Shared ${lastExport.name}` } : item));
      setShareMessage("The converted file was shared.");
      setLastExport(null);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") setShareMessage("Sharing cancelled. The converted file is still ready to save.");
      else setShareMessage(error instanceof Error ? `Could not share this file: ${error.message}` : "Could not share this file. Save it instead.");
    }
  }

  function clearQueue() {
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = null; }
    setQueue([]); setLastExport(null); setCompletedPreview(null); setInputMessage(""); setShareMessage("");
  }

  function selectWorkflowStep(step: WorkflowStep) {
    setActiveMobileStep(step);
    if (step === "settings") { setTab("convert"); setSettingsOpen(true); return; }
    if (step === "preview") {
      setTab("convert");
      if (completedPreview) { setPreviewPage(0); setPreviewKind("converted"); setPreviewZoom(1); setPreviewOpen(true); }
      else setInputMessage("Run a conversion first to create the actual output preview.");
      return;
    }
    setTab(step === "queue" ? "queue" : "convert");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = document.getElementById(`mobile-step-${step}`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
  }

  function nextPreviewPage(delta: number) {
    if (!completedPreview?.pages.length) return;
    setPreviewPage((current) => Math.max(0, Math.min(completedPreview.pages.length - 1, current + delta)));
    setPreviewZoom(1);
  }

  const shareSupported = typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function";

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
  const retryableItem = queue.find((item) => item.state === "Error" || item.state === "Cancelled" || item.state === "Discarded");
  return (
    <div className="book-tools-shell" ref={toolsShellRef}>
      <div className="tools-tabs" role="tablist" aria-label="Nooir Tools">
        <button type="button" role="tab" aria-selected={tab === "convert"} className={"tools-tab " + (tab === "convert" ? "is-active" : "")} onClick={() => { setTab("convert"); setActiveMobileStep("input"); }}>Universal Book Converter</button>
        <button type="button" role="tab" aria-selected={tab === "queue"} className={"tools-tab " + (tab === "queue" ? "is-active" : "")} onClick={() => { setTab("queue"); setActiveMobileStep("queue"); }}>Activity Queue{queue.length > 0 ? " · " + queue.length : ""}</button>
        <button type="button" role="tab" aria-selected={tab === "inspect"} className={"tools-tab " + (tab === "inspect" ? "is-active" : "")} onClick={() => setTab("inspect")}>Inspect XTC / XTCH</button>
        <button type="button" role="tab" aria-selected={tab === "web"} className={"tools-tab " + (tab === "web" ? "is-active" : "")} onClick={() => setTab("web")}>Web links / novels</button>
      </div>
      {<nav className="mobile-workflow" aria-label="Conversion workflow">
        {workflowSteps.map(({ id, label }, index) => <button key={id} type="button" className={activeMobileStep === id ? "is-current" : ""}
          aria-current={activeMobileStep === id ? "step" : undefined} onClick={() => selectWorkflowStep(id)}>
          <span>{String(index + 1).padStart(2, "0")}</span>{label}
        </button>)}
      </nav>}
      {tab === "convert" && <section className="tool-pane" aria-label="Universal Book Converter">
        {busy && isBackgrounded && <div className="notice notice-warn mobile-background-notice" role="status">This tab was backgrounded while converting. Some mobile browsers pause background work; check the progress below. If it stopped, cancel and retry. Files and progress are not saved after closing this page.</div>}
        <div className="notice notice-muted pwa-offline-note"><strong>Install Nooir for an app-like launch.</strong><span>Use your browser’s Install app option, or Safari’s Share → Add to Home Screen. After the first visit, the public app shell and local tools can open offline. Book files, exports, release notes and firmware are not cached by Nooir.</span></div>
        <div className="workflow-section input-section" id="mobile-step-input">
          <div className="mobile-step-heading"><span>01</span><div><strong>Choose your book</strong><small>Files remain on this device.</small></div></div>
          <div className="tool-file-actions">
            <label className="button button-secondary file-button">Choose book or images<input id="converter-files" type="file" multiple accept=".pdf,.epub,.cbz,.zip,.png,.jpg,.jpeg,.webp,.gif,.bmp,application/pdf,application/epub+zip,application/zip,image/*" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }} /></label>
            <label className="button button-quiet file-button mobile-camera-action">Take a photo<input id="converter-camera" type="file" accept="image/*" capture="environment" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }} /></label>
            <span className="quiet">No book content is uploaded to Nooir. Up to {MAX_QUEUE_ITEMS} files · 128 MiB total on mobile. Text-heavy EPUB and HEIC are not supported.</span>
          </div>
          {inputMessage && <div className="notice notice-warn input-message" role="status">{inputMessage}</div>}
          {queue.length > 0 && <div className="mobile-queued-files" aria-label="Selected input files">
            {queue.filter((item) => item.state === "Queued" || item.state === "Working" || item.state === "Ready").map((item) => <div key={item.id} className="mobile-queued-file">
              <span aria-hidden="true">▤</span><div><strong>{item.file.name}</strong><small>{(item.file.size / (1024 * 1024)).toFixed(1)} MiB · {item.state}</small></div>
            </div>)}
          </div>}
        </div>
        <div className="tool-control-grid">
          <div className="workflow-section converter-device" id="mobile-step-device">
            <div className="mobile-step-heading"><span>02</span><div><strong>Choose your reader</strong><small>Use a profile you can verify.</small></div></div>
            <label className="field-label" htmlFor="converter-device">Device profile</label>
            <select id="converter-device" value={device} onChange={(event) => { const value = event.target.value as DeviceId; setDevice(value); if (value === "x4classic" || value === "picco") setFormat("EPUB3"); else if (format === "EPUB2" || format === "EPUB3") setFormat("XTCH"); }}>
              {(Object.keys(deviceLabels) as DeviceId[]).map((id) => <option value={id} key={id}>{deviceLabels[id]}</option>)}
            </select>
            {(device === "x4pro" || device === "x4classic" || device === "picco") && <p className="field-hint">Experimental or stock-unverified profile. Exporting a file does not confirm reader compatibility; XTC/XTCH on X4 Pro needs compatible firmware.</p>}
          </div>
          <div className="workflow-section converter-output" id="mobile-step-output">
            <div className="mobile-step-heading"><span>03</span><div><strong>Choose an output</strong><small>Set the file format.</small></div></div>
            <label className="field-label" htmlFor="converter-format">Output format</label>
            <select id="converter-format" value={formatsFor(device).some(([value]) => value === format) ? format : "EPUB3"} onChange={(event) => setFormat(event.target.value)}>
              {formatsFor(device).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {queue.some((item) => /\.pdf$/i.test(item.file.name)) && (format === "EPUB2" || format === "EPUB3") && <div className="pdf-reflow-choice">
              <label className="tool-toggle"><input type="checkbox" checked={pdfTextReflow} onChange={(event) => setPdfTextReflow(event.target.checked)} /> Reflow extractable PDF text</label>
              <p className="field-hint">Safe selectable text reflows; scanned, illustrated or very short pages are preserved as bounded page images in order. Annotation appearances are preserved when embedded; visible annotations without appearances stop safely with guidance. No OCR.</p>
            </div>}
            <label className="tool-toggle simulated-device-handoff"><input type="checkbox" checked={queueToDemoReader} onChange={(event) => setQueueToDemoReader(event.target.checked)} /> Add output to simulated reader queue</label>
            <p className="field-hint simulated-handoff-hint">Metadata-only simulation for Activity Queue. It does not transfer file bytes or contact a device; the converted download remains available.</p>
          </div>
          <div>
            <label className="field-label" htmlFor="converter-title">Book title</label>
            <input id="converter-title" type="text" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Use each filename by default" />
          </div>
          <div className="workflow-section desktop-render-control" id="mobile-step-settings">
            <label className="field-label" htmlFor="converter-render-style">Rendering style · Nooir Hub</label>
            <select id="converter-render-style" value={renderAlgorithm} onChange={(event) => setRenderAlgorithm(event.target.value as GrayMode)}>
              <option value="LEGACY">Hub legacy · Floyd–Steinberg</option>
              <option value="FLOYD_STEINBERG">Floyd–Steinberg · prototype</option>
              <option value="ATKINSON">Atkinson · prototype</option>
              <option value="BAYER_8X8">Bayer 8 × 8 · prototype</option>
              <option value="THRESHOLD">Threshold · prototype</option>
            </select>
            {experimentalRenderStyle && <p className="field-hint render-parity-note" role="status">Prototype: this style has fixture-specific Android checks, but full Hub parity is not established across every device profile and output format.</p>}
          </div>
          <label className="tool-toggle"><input type="checkbox" checked={dither} disabled={renderAlgorithm !== "LEGACY"} onChange={(event) => setDither(event.target.checked)} /> Legacy dithering {renderAlgorithm === "LEGACY" ? (dither ? "· Floyd–Steinberg (Hub default)" : "· threshold") : "· used only by Hub legacy"}</label>
        </div>
        <button className="button button-secondary mobile-settings-launch" type="button" onClick={() => setSettingsOpen(true)}>
          Settings <span>Rendering, advanced options and Hub defaults</span>
        </button>
        <dialog className="mobile-settings-sheet" ref={settingsDialogRef} aria-labelledby="mobile-settings-title"
          onClose={() => setSettingsOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false); }}>
          <div className="sheet-grab-handle" aria-hidden="true" />
          <div className="sheet-heading"><div><p className="eyebrow">NOOIR HUB SETTINGS</p><h2 id="mobile-settings-title">Conversion settings</h2></div><button className="icon-button" type="button" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>×</button></div>
          <div className="sheet-content">
          <p className="quiet">Panel-by-panel and row-by-row export paths have Android X3/X4 golden coverage. Row mode preserves each horizontal tier; Context Peek applies to detected panels only. Files remain on this device.</p>
          <label className="field-label" htmlFor="mobile-render-style">Rendering style</label>
          <select id="mobile-render-style" value={renderAlgorithm} onChange={(event) => setRenderAlgorithm(event.target.value as GrayMode)}>
            <option value="LEGACY">Hub legacy · Floyd–Steinberg</option><option value="FLOYD_STEINBERG">Floyd–Steinberg · prototype</option><option value="ATKINSON">Atkinson · prototype</option><option value="BAYER_8X8">Bayer 8 × 8 · prototype</option><option value="THRESHOLD">Threshold · prototype</option>
          </select>
          {experimentalRenderStyle && <p className="field-hint render-parity-note" role="status">Prototype: this style has fixture-specific Android checks, but full Hub parity is not established across every device profile and output format.</p>}
          <label className="tool-toggle mobile-dither-setting"><input type="checkbox" checked={dither} disabled={renderAlgorithm !== "LEGACY"} onChange={(event) => setDither(event.target.checked)} /> Legacy dithering {renderAlgorithm === "LEGACY" ? (dither ? "· Floyd–Steinberg (Hub default)" : "· threshold") : "· Hub legacy only"}</label>
          <details className="tool-settings mobile-advanced-settings">
            <summary>Verified panel settings · XTC / XTCH</summary>
            <div className="reference-settings verified-settings">
              <label>Panel mode<select aria-label="Panel mode" value={panelPrefs.panelMode} onChange={(event) => setPanelPrefs((old) => ({ ...old, panelMode: event.target.value as PanelPrefs["panelMode"] }))}><option value="OFF">Off · whole page</option><option value="ROW_BY_ROW">Row by row · Auto Fit</option><option value="PANEL_BY_PANEL">Panel by panel · Auto Fit</option></select></label>
              <label>Reading order<select aria-label="Reading order" value={panelPrefs.rightToLeft ? "RTL" : "LTR"} onChange={(event) => setPanelPrefs((old) => ({ ...old, rightToLeft: event.target.value === "RTL" }))}><option value="RTL">Right to left · Hub default</option><option value="LTR">Left to right</option></select></label>
              <label>EPUB reading direction<select aria-label="EPUB reading direction" value={panelPrefs.epubDirectionMode} onChange={(event) => setPanelPrefs((old) => ({ ...old, epubDirectionMode: event.target.value as PanelPrefs["epubDirectionMode"] }))}><option value="AUTO">Auto from spine or language · Hub default</option><option value="LTR">Left to right</option><option value="RTL">Right to left</option></select></label>
              <label>Page orientation<select aria-label="Page orientation" value={panelPrefs.orientation} onChange={(event) => setPanelPrefs((old) => ({ ...old, orientation: event.target.value as HubOrientation }))}><option value="AUTO_FIT">Auto Fit · Hub geometry checked</option><option value="PORTRAIT">Portrait · Hub default</option><option value="LANDSCAPE">Landscape · Chromium raster checked · WebKit pending</option></select></label>
              <label>Context Peek<select aria-label="Context Peek" value={panelPrefs.contextPeekPercent} disabled={panelPrefs.panelMode !== "PANEL_BY_PANEL"} onChange={(event) => setPanelPrefs((old) => ({ ...old, contextPeekPercent: Number(event.target.value) as PanelPrefs["contextPeekPercent"] }))}><option value="0">Off · Hub default</option><option value="4">4% · verified</option></select></label>
              <label>Row overlap<select aria-label="Row overlap" value={panelPrefs.rowOverlapPercent} disabled={panelPrefs.panelMode !== "ROW_BY_ROW"} onChange={(event) => setPanelPrefs((old) => ({ ...old, rowOverlapPercent: Number(event.target.value) as PanelPrefs["rowOverlapPercent"] }))}><option value="8">8% · Hub default</option><option value="0">0%</option></select></label>
              <label className="reference-check"><input type="checkbox" aria-label="Show full page before panel frames" checked={panelPrefs.showFullPageBeforeSplits} disabled={panelPrefs.panelMode === "OFF"} onChange={(event) => setPanelPrefs((old) => ({ ...old, showFullPageBeforeSplits: event.target.checked }))} /> Show full page before panel frames</label>
              <label className="reference-check"><input type="checkbox" aria-label="Keep chapter opening page whole" checked={panelPrefs.keepChapterFirstPageWhole} onChange={(event) => setPanelPrefs((old) => ({ ...old, keepChapterFirstPageWhole: event.target.checked }))} /> Keep chapter opening page whole · Hub default</label>
              <label className="reference-check"><input type="checkbox" aria-label="Enlarge oversized panels" checked={panelPrefs.enlargeOversizedSplits} disabled={panelPrefs.panelMode === "OFF"} onChange={(event) => setPanelPrefs((old) => ({ ...old, enlargeOversizedSplits: event.target.checked }))} /> Enlarge oversized panels · Hub default · 50% minimum fill</label>
            </div>
          <p className="quiet">Hub panel geometry and reading order match the checked synthetic cases. Chromium page rasters match the pinned Android fixtures; WebKit raster parity remains open, including row conversion. Landscape reader compatibility is not implied. Webtoon, spread splitting and other settings remain prototypes.</p>
          </details>
          </div>
          <button className="button button-primary full-width sheet-done" type="button" onClick={() => setSettingsOpen(false)}>Done</button>
        </dialog>
        <div className="notice notice-muted tool-honesty"><strong>Local conversion · Hub parity in progress:</strong> PDF pages → XTC, XTCH, image EPUB 2/3 or CBZ; image-led EPUB → XTC/XTCH; CBZ / image ZIP and raster images → XTC, XTCH, EPUB 2, EPUB 3 or CBZ; ZIP compression-only. Verified panel and row controls cover Android/Chromium synthetic X3 XTC and X4/X4 Pro XTCH cases, including row coordinates, order, overview and Context Peek where supported. Other decoder, page-style, archive-writer and reader-compatibility paths remain prototypes. Work stays on-device and is bounded to 128 MiB inputs, 256 MiB expanded/temp data, 300 output pages and 40 megapixels per conversion.</div>
        <details className="tool-settings">
          <summary>Verified manga settings and remaining Hub prototypes</summary>
          <p className="quiet">Hub defaults are whole-page mode, RTL, Context Peek off, no overview, chapter opening page whole and 50% minimum screen fill. Panel-by-panel uses Paged + Auto Fit + 0% overlap; Row by Row keeps horizontal tiers with Hub’s 8% overlap.</p>
          <div className="reference-settings">
            <label>Panel mode<select aria-label="Panel mode" value={panelPrefs.panelMode} onChange={(event) => setPanelPrefs((old) => ({ ...old, panelMode: event.target.value as PanelPrefs["panelMode"] }))}><option value="OFF">Off · whole page</option><option value="ROW_BY_ROW">Row by row · Auto Fit</option><option value="PANEL_BY_PANEL">Panel by panel · Auto Fit</option></select></label>
            <label>Reading order<select aria-label="Reading order" value={panelPrefs.rightToLeft ? "RTL" : "LTR"} onChange={(event) => setPanelPrefs((old) => ({ ...old, rightToLeft: event.target.value === "RTL" }))}><option value="RTL">Right to left · Hub default</option><option value="LTR">Left to right</option></select></label>
            <label>EPUB reading direction<select aria-label="EPUB reading direction" value={panelPrefs.epubDirectionMode} onChange={(event) => setPanelPrefs((old) => ({ ...old, epubDirectionMode: event.target.value as PanelPrefs["epubDirectionMode"] }))}><option value="AUTO">Auto from spine or language · Hub default</option><option value="LTR">Left to right</option><option value="RTL">Right to left</option></select></label>
              <label>Page orientation<select aria-label="Page orientation" value={panelPrefs.orientation} onChange={(event) => setPanelPrefs((old) => ({ ...old, orientation: event.target.value as HubOrientation }))}><option value="AUTO_FIT">Auto Fit · Hub geometry checked</option><option value="PORTRAIT">Portrait · Hub default</option><option value="LANDSCAPE">Landscape · Chromium raster checked · WebKit pending</option></select></label>
            <label>Context Peek<select aria-label="Context Peek" value={panelPrefs.contextPeekPercent} disabled={panelPrefs.panelMode !== "PANEL_BY_PANEL"} onChange={(event) => setPanelPrefs((old) => ({ ...old, contextPeekPercent: Number(event.target.value) as PanelPrefs["contextPeekPercent"] }))}><option value="0">Off · Hub default</option><option value="4">4% · verified</option></select></label>
            <label>Row overlap<select aria-label="Row overlap" value={panelPrefs.rowOverlapPercent} disabled={panelPrefs.panelMode !== "ROW_BY_ROW"} onChange={(event) => setPanelPrefs((old) => ({ ...old, rowOverlapPercent: Number(event.target.value) as PanelPrefs["rowOverlapPercent"] }))}><option value="8">8% · Hub default</option><option value="0">0%</option></select></label>
            <label className="reference-check"><input type="checkbox" aria-label="Show full page before panel frames" checked={panelPrefs.showFullPageBeforeSplits} disabled={panelPrefs.panelMode === "OFF"} onChange={(event) => setPanelPrefs((old) => ({ ...old, showFullPageBeforeSplits: event.target.checked }))} /> Show full page before panel frames</label>
            <label className="reference-check"><input type="checkbox" aria-label="Keep chapter opening page whole" checked={panelPrefs.keepChapterFirstPageWhole} onChange={(event) => setPanelPrefs((old) => ({ ...old, keepChapterFirstPageWhole: event.target.checked }))} /> Keep chapter opening page whole · Hub default</label>
            <label className="reference-check"><input type="checkbox" aria-label="Enlarge oversized panels" checked={panelPrefs.enlargeOversizedSplits} disabled={panelPrefs.panelMode === "OFF"} onChange={(event) => setPanelPrefs((old) => ({ ...old, enlargeOversizedSplits: event.target.checked }))} /> Enlarge oversized panels · Hub default · 50% minimum fill</label>
            <label>Page layout<select disabled defaultValue="auto"><option value="auto">Auto</option><option>Paged · prototype</option><option>Webtoon · prototype</option></select></label>
            <label>Page orientation<select aria-label="Page orientation" value={panelPrefs.orientation} onChange={(event) => setPanelPrefs((old) => ({ ...old, orientation: event.target.value as HubOrientation }))}><option value="AUTO_FIT">Auto Fit · Hub geometry checked</option><option value="PORTRAIT">Portrait · Hub default</option><option value="LANDSCAPE">Landscape · Chromium raster checked · WebKit pending</option></select></label>
            <label>Contrast<select disabled defaultValue="50"><option value="50">50 · neutral</option><option>55</option><option>60</option></select></label>
            <label>EPUB pages per XHTML<select disabled defaultValue="1"><option value="1">1 · Hub default</option><option value="0">Whole chapter</option></select></label>
            <label>Landscape rotation<select disabled defaultValue="clockwise"><option value="clockwise">Clockwise</option><option>Counterclockwise</option></select></label>
            <label className="reference-check"><input type="checkbox" disabled /> Crop white margins · prototype</label>
            <label className="reference-check"><input type="checkbox" disabled defaultChecked /> Split manga spreads · prototype</label>
            <label className="reference-check"><input type="checkbox" disabled defaultChecked /> Include cover · EPUB color off</label>
            <label className="reference-check"><input type="checkbox" disabled /> Extended XTC metadata · off</label>
            <label className="reference-check"><input type="checkbox" disabled /> Panel diagnostics · off</label>
          </div>
        </details>
        <div className="workflow-section mobile-preview-step" id="mobile-step-preview">
          {completedPreview ? <section className="conversion-preview" aria-live="polite">
            <div className="tool-subhead"><h3>Source and converted preview</h3><span className="quiet">First {completedPreview.pages.length} converted pages · {completedPreview.name}</span></div>
            <div className="preview-comparison">
              <figure className="book-preview source-preview"><img src={completedPreview.sourceUrl} alt="Original source page, fitted to the selected device profile" /><figcaption>Original source page</figcaption></figure>
              <PixelPreview width={completedPreview.pages[0]!.width} height={completedPreview.pages[0]!.height} pixels={completedPreview.pages[0]!.pixels} format={completedPreview.format} title="Converted e-ink page" />
            </div>
            <p className="quiet">The source preview is fitted to the selected screen. Converted pages show the actual quantized output.</p>
            <button type="button" className="button button-secondary full-width mobile-open-preview" onClick={() => { setPreviewPage(0); setPreviewKind("converted"); setPreviewZoom(1); setPreviewOpen(true); }}>Open full-screen preview</button>
            <div className="preview-grid">{completedPreview.pages.map((preview, index) => <PixelPreview key={index} width={preview.width} height={preview.height} pixels={preview.pixels} format={completedPreview.format} title={"Page " + (index + 1)} />)}</div>
          </section> : <div className="preview-empty-state"><div className="mobile-step-heading"><span>05</span><div><strong>Preview the result</strong><small>Conversion previews show the actual exported page pixels.</small></div></div><p className="quiet">Your first output preview will appear here after conversion. Source and completed-file preview stay on this device.</p></div>}
        </div>
        {queue.length > 0 && <div className="tool-queue-preview">
          <div className="tool-subhead"><strong>Activity Queue</strong><button type="button" className="text-link" onClick={() => setTab("queue")}>View queue</button></div>
          <ul>{queue.slice(-4).map((item) => <li key={item.id}><span>{item.file.name}</span><strong>{item.state}</strong></li>)}</ul>
        </div>}
        <div className="tool-actions">
          <button type="button" className="button button-primary" disabled={busy || queuedCount === 0} onClick={() => void processQueue()}>{busy ? "Processing queue…" : "Convert " + queuedCount + " queued " + (queuedCount === 1 ? "item" : "items")}</button>
          {busy && <button type="button" className="button button-secondary" onClick={cancel}>Cancel processing</button>}
          <button type="button" className="text-link" disabled={busy} onClick={clearQueue}>Clear queue</button>
        </div>
        {toolsInView && <div className="mobile-action-bar" id="mobile-step-convert">
          {busy ? <div className="mobile-progress-block" role="status">
            <div className="mobile-progress-label"><span>{queue.find((item) => item.id === activeId)?.file.name || "Converting"}</span><strong>{Math.round((queue.find((item) => item.id === activeId)?.progress || 0) * 100)}%</strong></div>
            <progress max="1" value={queue.find((item) => item.id === activeId)?.progress || 0} aria-label="Current conversion progress" />
            <button type="button" className="button button-secondary full-width" onClick={cancel}>Cancel conversion</button>
          </div> : lastExport ? <div className="mobile-export-actions">
            <p role="status">Converted file is ready. Save it or share it with an installed app.</p>
            <ManualHandoffInstructions />
            <button type="button" className="button button-primary full-width" onClick={saveLastExport}>Save converted file</button>
            {shareSupported && <button type="button" className="button button-secondary full-width" onClick={() => void shareLastExport()}>Share file…</button>}
            <button type="button" className="text-link" onClick={discardLastExport}>Discard temporary export</button>
            {shareMessage && <small role="status">{shareMessage}</small>}
          </div> : <>
            <div className="mobile-action-caption"><span>Nooir Tools</span><strong>{queuedCount ? `${queuedCount} ready in queue` : "Choose a book to begin"}</strong></div>
            <button type="button" className="button button-primary full-width" disabled={busy || queuedCount === 0} onClick={() => void processQueue()}>{queuedCount ? "Convert next item" : "Choose a book first"}</button>
            {shareMessage && <small role="status">{shareMessage}</small>}
          </>}
        </div>}
        <dialog className="preview-fullscreen" ref={previewDialogRef} aria-labelledby="full-preview-title"
          onClose={() => setPreviewOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) setPreviewOpen(false); }}>
          {completedPreview && <>
            <header className="preview-dialog-header"><div><p className="eyebrow">ACTUAL CONVERSION PREVIEW</p><h2 id="full-preview-title">{completedPreview.name}</h2></div><button className="icon-button" type="button" aria-label="Close preview" onClick={() => setPreviewOpen(false)}>×</button></header>
            <div className="preview-view-toggle" role="group" aria-label="Preview source or converted page">
              <button type="button" className={previewKind === "original" ? "is-active" : ""} onClick={() => { setPreviewKind("original"); setPreviewZoom(1); }}>Original</button>
              <button type="button" className={previewKind === "converted" ? "is-active" : ""} onClick={() => { setPreviewKind("converted"); setPreviewZoom(1); }}>Converted</button>
            </div>
            <div className="fullscreen-preview-stage" onTouchStart={(event) => { touchStartXRef.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={(event) => {
              if (previewKind !== "converted" || previewZoom !== 1 || touchStartXRef.current === null) return;
              const delta = (event.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
              if (Math.abs(delta) > 55) nextPreviewPage(delta < 0 ? 1 : -1);
              touchStartXRef.current = null;
            }}>
              {previewKind === "original" ? <img className="fullscreen-source-page" src={completedPreview.sourceUrl} alt="Original source page" style={{ transform: `scale(${previewZoom})` }} /> : <PixelPreview className="fullscreen-output-page" width={completedPreview.pages[previewPage]!.width} height={completedPreview.pages[previewPage]!.height} pixels={completedPreview.pages[previewPage]!.pixels} format={completedPreview.format} title={`Converted page ${previewPage + 1}`} style={{ transform: `scale(${previewZoom})` }} />}
            </div>
            <footer className="preview-dialog-footer">
              <div className="page-navigation"><button type="button" className="icon-button" aria-label="Previous page" disabled={previewKind !== "converted" || previewPage === 0} onClick={() => nextPreviewPage(-1)}>‹</button><span>{previewKind === "original" ? "Original" : `Page ${previewPage + 1} of ${completedPreview.pages.length}`}</span><button type="button" className="icon-button" aria-label="Next page" disabled={previewKind !== "converted" || previewPage >= completedPreview.pages.length - 1} onClick={() => nextPreviewPage(1)}>›</button></div>
              <div className="zoom-controls" aria-label="Preview zoom"><button type="button" className="icon-button" aria-label="Zoom out" disabled={previewZoom <= 0.75} onClick={() => setPreviewZoom((value) => Math.max(0.75, Number((value - 0.25).toFixed(2))))}>−</button><span>{Math.round(previewZoom * 100)}%</span><button type="button" className="icon-button" aria-label="Zoom in" disabled={previewZoom >= 3} onClick={() => setPreviewZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))}>+</button></div>
            </footer>
          </>}
        </dialog>
      </section>}
      {tab === "queue" && <section className="tool-pane" aria-label="Activity Queue">
        <div className="tool-subhead" id="mobile-step-queue"><h3>Activity Queue</h3><span className="quiet">Session-only · files process locally in order</span></div>
        {queue.length === 0 ? <p className="quiet">No jobs are queued. Add a local archive or image in Universal Book Converter.</p> : <ul className="activity-list">{queue.map((item) => <li key={item.id}>
          <div className="activity-line"><strong>{item.file.name}</strong><span>{item.state}</span></div>
          <progress max="1" value={item.progress} aria-label={item.file.name + " conversion progress"} />
          <small>{item.message || (item.state === "Queued" ? "Waiting for conversion." : item.state)}</small>
          {item.state === "Downloaded" && <a className="text-link activity-handoff-link" href="#devices">Open reader pages for manual transfer</a>}
          {!busy && (item.state === "Error" || item.state === "Cancelled" || item.state === "Discarded") && <button className="button button-secondary" type="button" aria-label={`Retry conversion of ${item.file.name}`} onClick={() => retryConversion(item.id)}>Retry conversion</button>}
        </li>)}</ul>}
        <div className="tool-actions"><button className="button button-primary" type="button" disabled={busy || queuedCount === 0} onClick={() => void processQueue()}>Process queued jobs</button>{busy && <button className="button button-secondary" type="button" onClick={cancel}>Cancel processing</button>}</div>
        {toolsInView && <div className="mobile-action-bar" id="mobile-step-queue-action">
          {busy ? <div className="mobile-progress-block" role="status">
            <div className="mobile-progress-label"><span>{queue.find((item) => item.id === activeId)?.file.name || "Processing queue"}</span><strong>{Math.round((queue.find((item) => item.id === activeId)?.progress || 0) * 100)}%</strong></div>
            <progress max="1" value={queue.find((item) => item.id === activeId)?.progress || 0} aria-label="Current queue progress" />
            <button type="button" className="button button-secondary full-width" onClick={cancel}>Cancel conversion</button>
          </div> : lastExport ? <div className="mobile-export-actions">
            <p role="status">Converted file is ready. Save it or share it with an installed app.</p>
            <ManualHandoffInstructions />
            <button type="button" className="button button-primary full-width" onClick={saveLastExport}>Save converted file</button>
            {shareSupported && <button type="button" className="button button-secondary full-width" onClick={() => void shareLastExport()}>Share file…</button>}
            <button type="button" className="text-link" onClick={discardLastExport}>Discard temporary export</button>
            {shareMessage && <small role="status">{shareMessage}</small>}
          </div> : retryableItem ? <div className="mobile-export-actions">
            <div className="mobile-action-caption"><span>Activity Queue</span><strong>{retryableItem.file.name} can be retried</strong></div>
            <button type="button" className="button button-primary full-width" aria-label={`Retry conversion of ${retryableItem.file.name}`} onClick={() => retryConversion(retryableItem.id)}>Retry conversion</button>
          </div> : <>
            <div className="mobile-action-caption"><span>Activity Queue</span><strong>{queuedCount ? `${queuedCount} ready to convert` : "No queued items"}</strong></div>
            <button type="button" className="button button-primary full-width" disabled={queuedCount === 0} onClick={() => void processQueue()}>Process queued jobs</button>
          </>}
        </div>}
        {showDemoTransferQueue && <MockTransfers api={getDemoReaderApi()} />}
      </section>}
      {tab === "inspect" && <section className="tool-pane" aria-label="Inspect XTC / XTCH output">
        <h3>Inspect a finished XTC / XTCH file</h3>
        <p className="quiet">Reads the exported binary index and every page payload, then decodes up to 6 page previews. No firmware or device connection is involved.</p>
        <label className="button button-secondary file-button">Choose .xtc or .xtch<input type="file" accept=".xtc,.xtch,application/octet-stream" onChange={(event) => { inspectFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
        {inspectBusy && <p role="status">Reading {inspectName}…</p>}
        {inspectError && <div className="notice notice-warn" role="alert">{inspectError}</div>}
        {inspection && <div className="inspection-card" aria-live="polite">
          <strong>{inspectName}</strong>
          <p>{inspection.format} · {inspection.pageCount} pages · {inspection.width} × {inspection.height}px{inspection.title ? " · “" + inspection.title + "”" : ""}{inspection.author ? ` · ${inspection.author}` : ""} · {inspection.direction.replaceAll("_", " ")}{inspection.chapters.length ? ` · ${inspection.chapters.length} chapters` : ""}</p>
          <div className="preview-grid">{inspection.thumbnails.map((preview, index) => { const copy = new Uint8Array(preview.pixels.length); copy.set(preview.pixels); return <PixelPreview key={index} width={preview.width} height={preview.height} pixels={copy.buffer} format={inspection.format} title={"Page " + (index + 1)} pixelsAreGrayscale />; })}</div>
        </div>}
      </section>}
      {tab === "web" && <WebBookConverter />}
    </div>
  );
}
