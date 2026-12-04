import { zipSync, unzipSync, type Zippable } from "fflate";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { assertInputSize, assertOutputBounds, assertZipBounds, MAX_EXPANDED_BYTES, MAX_INPUT_IMAGE_PIXELS, MAX_OUTPUT_PAGES, MAX_OUTPUT_PIXELS } from "./conversionBounds";
import { readImagePagesFromEpub } from "./epubImages";
import { inspectXtcBook, quantizeGray, writeXtcBook, type GrayMode, type QuantizedPage } from "./xtc";

type ConvertRequest = { id: string; action: "convert"; file: File; device: string; format: string; title: string; dither: boolean; renderAlgorithm: GrayMode };
type InspectRequest = { id: string; action: "inspect"; file: File };
type Request = ConvertRequest | InspectRequest;
type Reply =
  | { id: string; type: "progress"; value: number; message: string }
  | { id: string; type: "result"; name: string; mime: string; bytes: ArrayBuffer; details: unknown }
  | { id: string; type: "error"; message: string };
const send = (msg: Reply, transfer: Transferable[] = []) => postMessage(msg, transfer);
const profiles: Record<string, { width: number; height: number }> = {
  x3: { width: 528, height: 792 }, x4: { width: 480, height: 800 },
  x4pro: { width: 480, height: 800 }, x4classic: { width: 480, height: 800 },
  picco: { width: 480, height: 800 },
};
function copyArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function isImage(name: string): boolean { return /\.(png|jpe?g|webp|gif|bmp)$/i.test(name); }
function sortedImages(files: Record<string, Uint8Array>): Array<[string, Uint8Array]> {
  return Object.entries(files).filter(([name, bytes]) => isImage(name) && bytes.length > 0)
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}
function mimeFor(name: string): string {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : ext === "bmp" ? "image/bmp" : "image/png";
}
function safeName(name: string): string { return name.replace(/[^a-zA-Z0-9_. -]/g, "_"); }
type RasterPage = { page: QuantizedPage; png: Uint8Array; originalPreview?: Uint8Array };
async function raster(data: Uint8Array, size: { width: number; height: number }, format: string, dither: boolean, renderAlgorithm: GrayMode, includeOriginalPreview = false): Promise<RasterPage> {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") throw new Error("Local image conversion requires a current Chromium browser with worker canvas support.");
  const bitmap = await createImageBitmap(new Blob([copyArrayBuffer(data)]));
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > MAX_INPUT_IMAGE_PIXELS) throw new Error("Image exceeds the safe 16 megapixel decode limit.");
    const canvas = new OffscreenCanvas(size.width, size.height), ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Browser image canvas could not be created.");
    ctx.fillStyle = "white"; ctx.fillRect(0, 0, size.width, size.height);
    const scale = Math.min(size.width / bitmap.width, size.height / bitmap.height);
    const w = bitmap.width * scale, h = bitmap.height * scale;
    ctx.drawImage(bitmap, (size.width - w) / 2, (size.height - h) / 2, w, h);
    const originalPreview = includeOriginalPreview
      ? new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer())
      : undefined;
    const rgba = ctx.getImageData(0, 0, size.width, size.height).data, gray = new Uint8Array(size.width * size.height);
    for (let i = 0; i < gray.length; i++) {
      const p = i * 4; gray[i] = Math.round((rgba[p]! * 299 + rgba[p + 1]! * 587 + rgba[p + 2]! * 114) / 1000);
    }
    const depth = format === "XTC" ? 1 : 2;
    const page = quantizeGray(size.width, size.height, gray, depth, renderAlgorithm, dither);
    const pngCanvas = new OffscreenCanvas(size.width, size.height), pngCtx = pngCanvas.getContext("2d");
    if (!pngCtx) throw new Error("Browser preview canvas could not be created.");
    const output = new Uint8ClampedArray(gray.length * 4);
    const max = depth === 1 ? 1 : 3;
    for (let i = 0; i < gray.length; i++) {
      const value = Math.round(page.levels[i]! * 255 / max), p = i * 4;
      output[p] = value; output[p + 1] = value; output[p + 2] = value; output[p + 3] = 255;
    }
    pngCtx.putImageData(new ImageData(output, size.width, size.height), 0, 0);
    const png = new Uint8Array(await (await pngCanvas.convertToBlob({ type: "image/png" })).arrayBuffer());
    return { page, png, originalPreview };
  } finally { bitmap.close(); }
}
async function renderPdf(data: Uint8Array, size: { width: number; height: number }, id: string): Promise<Record<string, Uint8Array>> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loading = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    enableXfa: false,
    maxImageSize: 16_000_000,
    stopAtErrors: true,
  });
  let document: Awaited<typeof loading.promise> | undefined;
  try {
    document = await loading.promise;
    assertOutputBounds(document.numPages, size.width, size.height);
    if (typeof OffscreenCanvas === "undefined") throw new Error("PDF conversion requires a browser with worker canvas support.");
    const pages: Record<string, Uint8Array> = {};
    let encodedBytes = 0;
    for (let index = 1; index <= document.numPages; index++) {
      const page = await document.getPage(index);
      try {
        const original = page.getViewport({ scale: 1 });
        const scale = Math.min(size.width / original.width, size.height / original.height);
        const viewport = page.getViewport({ scale });
        const canvas = new OffscreenCanvas(size.width, size.height);
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Browser PDF canvas could not be created.");
        context.fillStyle = "white";
        context.fillRect(0, 0, size.width, size.height);
        const left = (size.width - viewport.width) / 2;
        const top = (size.height - viewport.height) / 2;
        await page.render({
          canvas: null,
          canvasContext: context as unknown as CanvasRenderingContext2D,
          viewport,
          transform: [1, 0, 0, 1, left, top],
          background: "#ffffff",
          annotationMode: pdfjs.AnnotationMode.DISABLE,
        }).promise;
        const png = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
        encodedBytes += png.length;
        if (encodedBytes > MAX_EXPANDED_BYTES) throw new Error("Rendered PDF pages exceed the 256 MiB temporary-data limit.");
        pages[`page-${String(index).padStart(4, "0")}.png`] = png;
        send({ id, type: "progress", value: index / document.numPages, message: `Rendered PDF page ${index} of ${document.numPages}` });
      } finally { page.cleanup(); }
    }
    return pages;
  } catch (error) {
    if (error instanceof Error && /PDF|page|canvas|megapixel|MiB|300/.test(error.message)) throw error;
    throw new Error("PDF could not be rendered. Check that it is not damaged, password-protected, or using unsupported interactive content.");
  } finally {
    await loading.destroy();
  }
}
function pagePreview(page: QuantizedPage, depth: number): { width: number; height: number; pixels: ArrayBuffer } {
  const copy = page.levels.slice();
  return { width: page.width, height: page.height, pixels: copy.buffer };
}
function makeEpub(images: readonly { name: string; bytes: Uint8Array }[], title: string, version: "2.0" | "3.0"): Uint8Array {
  const enc = new TextEncoder(), safeTitle = title.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]!);
  const files: Zippable = {};
  // EPUB requires the first ZIP member to be an uncompressed mimetype file.
  files.mimetype = [enc.encode("application/epub+zip"), { level: 0 }];
  const manifest: string[] = [], spine: string[] = [];
  images.forEach((image, i) => {
    const id = "page-" + (i + 1), filename = id + ".png";
    files["OEBPS/images/" + filename] = image.bytes;
    files["OEBPS/text/" + id + ".xhtml"] = enc.encode(
      "<?xml version=\"1.0\" encoding=\"UTF-8\"?><html xmlns=\"http://www.w3.org/1999/xhtml\"><head><title>" + safeTitle + " " + (i + 1) + "</title><meta name=\"viewport\" content=\"width=device-width,height=device-height\"/><style>html,body{margin:0;height:100%;text-align:center}img{max-width:100%;max-height:100%;object-fit:contain}</style></head><body><img src=\"../images/" + filename + "\" alt=\"Page " + (i + 1) + "\"/></body></html>",
    );
    manifest.push("<item id=\"" + id + "-image\" href=\"images/" + filename + "\" media-type=\"image/png\"/>");
    manifest.push("<item id=\"" + id + "\" href=\"text/" + id + ".xhtml\" media-type=\"application/xhtml+xml\"/>");
    spine.push("<itemref idref=\"" + id + "\"/>");
  });
  files["META-INF/container.xml"] = enc.encode("<?xml version=\"1.0\"?><container version=\"1.0\" xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"OEBPS/content.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles></container>");
  const id = "urn:uuid:" + crypto.randomUUID();
  const metadata = "<metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><dc:identifier id=\"bookid\">" + id + "</dc:identifier><dc:title>" + safeTitle + "</dc:title><dc:language>en</dc:language>";
  const opf = version === "3.0"
    ? "<?xml version=\"1.0\"?><package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"bookid\" xml:lang=\"en\">" + metadata + "<meta property=\"dcterms:modified\">" + new Date().toISOString().replace(/\.\d{3}Z$/, "Z") + "</meta></metadata><manifest>" + manifest.join("") + "</manifest><spine page-progression-direction=\"rtl\">" + spine.join("") + "</spine></package>"
    : "<?xml version=\"1.0\"?><package xmlns=\"http://www.idpf.org/2007/opf\" version=\"2.0\" unique-identifier=\"bookid\">" + metadata + "</metadata><manifest>" + manifest.join("") + "</manifest><spine page-progression-direction=\"rtl\">" + spine.join("") + "</spine></package>";
  files["OEBPS/content.opf"] = enc.encode(opf);
  return zipSync(files, { level: 6, mtime: new Date(2020, 0, 1) });
}

async function convert(req: ConvertRequest): Promise<void> {
  assertInputSize(req.file.size);
  if (!profiles[req.device]) throw new Error("Choose a Nooir Hub device profile.");
  if (!["XTC", "XTCH", "CBZ", "EPUB2", "EPUB3", "COMPRESS"].includes(req.format)) throw new Error("This output format is not available.");
  const input = new Uint8Array(await req.file.arrayBuffer());
  const imageInput = isImage(req.file.name);
  const epubInput = /\.epub$/i.test(req.file.name);
  const pdfInput = /\.pdf$/i.test(req.file.name);
  if (epubInput && !["XTC", "XTCH"].includes(req.format)) throw new Error("Hub-compatible EPUB import currently exports XTC or XTCH only.");
  if (pdfInput && req.format === "COMPRESS") throw new Error("PDF input cannot use ZIP compression-only. Choose XTC, XTCH, EPUB or CBZ.");
  let files: Record<string, Uint8Array>;
  let entries: Array<[string, Uint8Array]> | undefined;
  if (imageInput) files = { [req.file.name]: input };
  else if (epubInput) {
    assertZipBounds(input);
    files = unzipSync(input);
    entries = readImagePagesFromEpub(files);
  }
  else if (pdfInput) {
    files = await renderPdf(input, profiles[req.device]!, req.id);
    entries = Object.entries(files);
  }
  else {
    if (!/\.(zip|cbz)$/i.test(req.file.name)) throw new Error("This browser build accepts images, image-led EPUBs, PDFs, CBZ and image ZIP archives.");
    assertZipBounds(input); files = unzipSync(input);
  }
  const title = req.title.trim() || req.file.name.replace(/\.[^.]+$/, "");
  if (req.format === "COMPRESS") {
    const out = zipSync(files, { level: 9 });
    const buffer = copyArrayBuffer(out);
    send({ id: req.id, type: "result", name: safeName(title) + "_compressed.zip", mime: "application/zip", bytes: buffer, details: { compressionOnly: true } }, [buffer]);
    return;
  }
  entries ??= sortedImages(files);
  if (!entries.length) throw new Error("No supported raster images were found in the archive.");
  if (entries.length > MAX_OUTPUT_PAGES) throw new Error("Archive contains more than 300 pages; split it into smaller books.");
  if (req.format === "CBZ") {
    const outFiles: Record<string, Uint8Array> = {};
    entries.forEach(([name, bytes], i) => { outFiles[String(i + 1).padStart(4, "0") + "_" + safeName(name.split("/").pop() || "page.png")] = bytes; });
    const out = zipSync(outFiles, { level: 1 });
    const buffer = copyArrayBuffer(out);
    send({ id: req.id, type: "result", name: safeName(title) + ".cbz", mime: "application/vnd.comicbook+zip", bytes: buffer, details: { pageCount: entries.length } }, [buffer]);
    return;
  }
  const target = profiles[req.device]!;
  if (req.format === "XTCH" && target.height % 8) throw new Error("Selected profile height is incompatible with XTCH.");
  const pages: QuantizedPage[] = [], epubPages: { name: string; bytes: Uint8Array }[] = [], previews: { width: number; height: number; pixels: ArrayBuffer }[] = [];
  let originalPreview: Uint8Array | undefined;
  let pixels = 0;
  for (let i = 0; i < entries.length; i++) {
    const [name, bytes] = entries[i]!, result = await raster(bytes, target, req.format, req.dither, req.renderAlgorithm, i === 0);
    if (i === 0) originalPreview = result.originalPreview;
    pixels += target.width * target.height;
    if (pixels > MAX_OUTPUT_PIXELS) throw new Error("Book exceeds the 40 megapixel memory limit.");
    pages.push(result.page); epubPages.push({ name, bytes: result.png });
    if (i < 5) previews.push(pagePreview(result.page, req.format === "XTC" ? 1 : 2));
    send({ id: req.id, type: "progress", value: (i + 1) / entries.length, message: "Rendered page " + (i + 1) + " of " + entries.length });
  }
  let output: Uint8Array, name: string, mime: string;
  const safe = safeName(title);
  if (req.format === "XTC" || req.format === "XTCH") {
    output = writeXtcBook(req.format, pages, title); name = safe + "." + req.format.toLowerCase(); mime = "application/octet-stream";
  } else {
    output = makeEpub(epubPages, title, req.format === "EPUB2" ? "2.0" : "3.0"); name = safe + ".epub"; mime = "application/epub+zip";
  }
  const outputBuffer = copyArrayBuffer(output);
  const originalBuffer = originalPreview ? copyArrayBuffer(originalPreview) : undefined;
  send({ id: req.id, type: "result", name, mime, bytes: outputBuffer, details: { format: req.format, pageCount: entries.length, width: target.width, height: target.height, previews, originalPreview: originalBuffer } }, [outputBuffer, ...previews.map((p) => p.pixels), ...(originalBuffer ? [originalBuffer] : [])]);
}
async function handle(req: Request): Promise<void> {
  try {
    if (req.action === "convert") { await convert(req); return; }
    assertInputSize(req.file.size);
    const bytes = new Uint8Array(await req.file.arrayBuffer()), details = inspectXtcBook(bytes), buffer = copyArrayBuffer(bytes);
    send({ id: req.id, type: "result", name: req.file.name, mime: req.file.type, bytes: buffer, details }, [buffer]);
  } catch (error) {
    send({ id: req.id, type: "error", message: error instanceof Error ? error.message : "Local conversion could not be completed." });
  }
}
self.addEventListener("message", (event: MessageEvent<Request>) => { void handle(event.data); });
