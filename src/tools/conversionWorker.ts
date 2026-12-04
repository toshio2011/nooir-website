import { zipSync, unzipSync, type Zippable } from "fflate";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { assertInputSize, assertOutputBounds, assertZipBounds, MAX_EXPANDED_BYTES, MAX_INPUT_IMAGE_PIXELS, MAX_OUTPUT_PAGES, MAX_OUTPUT_PIXELS } from "./conversionBounds";
import { readImagePagesFromEpub } from "./epubImages";
import { inspectXtcBook, quantizeGray, writeXtcBook, type GrayMode, type QuantizedPage } from "./xtc";
import { planHubOutputFrames, trimHubLegacyPageMargins, type HubMangaOptions, type HubOutputFrame } from "./hubGeometry";
import { runHubPanelDetection, runHubSourceRegions } from "./hubPanel";
import { compareHubNaturalPageNames, runHubDetectedPanelTrim } from "./hubPanel";

type ConvertRequest = { id: string; action: "convert"; file: File; device: string; format: string; title: string; dither: boolean; renderAlgorithm: GrayMode; manga?: Partial<HubMangaOptions> };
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
    .sort(([a], [b]) => compareHubNaturalPageNames(a, b));
}
function mimeFor(name: string): string {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : ext === "bmp" ? "image/bmp" : "image/png";
}
function safeName(name: string): string { return name.replace(/[^a-zA-Z0-9_. -]/g, "_"); }
type RasterPage = { page: QuantizedPage; png: Uint8Array; originalPreview?: Uint8Array };
type RasterFrameOptions = HubMangaOptions & { landscapeClockwise: boolean; contrast: number };
const defaultMangaOptions: RasterFrameOptions = {
  layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true,
  orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF",
  showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true,
  minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
  landscapeClockwise: true, contrast: 50,
};

function mangaOptions(value: Partial<HubMangaOptions> | undefined): RasterFrameOptions {
  const options = { ...defaultMangaOptions, ...value };
  if (!(["AUTO", "PAGED", "WEBTOON"] as string[]).includes(options.layout) ||
      !(["PORTRAIT", "LANDSCAPE", "AUTO_FIT"] as string[]).includes(options.orientation) ||
      !(["OFF", "ROW_BY_ROW", "PANEL_BY_PANEL"] as string[]).includes(options.panelMode)) {
    throw new Error("Unsupported Hub manga conversion setting.");
  }
  return {
    ...options,
    overlapPercent: Math.max(0, Math.min(50, Math.trunc(options.overlapPercent))),
    contextPeekPercent: Math.max(0, Math.min(8, Math.trunc(options.contextPeekPercent))),
    minimumScreenFillPercent: Math.max(25, Math.min(80, Math.trunc(options.minimumScreenFillPercent))),
  };
}

function grayFromRgba(rgba: Uint8ClampedArray, contrast: number): Uint8Array {
  const gray = new Uint8Array(rgba.length / 4);
  const boost = Math.fround(Math.min(2, Math.max(0.15, contrast / 50)));
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    const luminance = Math.trunc((rgba[p]! * 299 + rgba[p + 1]! * 587 + rgba[p + 2]! * 114) / 1000);
    const contrasted = Math.fround(128 + Math.fround((luminance - 128) * boost));
    gray[i] = Math.max(0, Math.min(255, Math.trunc(contrasted)));
  }
  return gray;
}

function grayWithWhiteAlpha(rgba: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    const alpha = rgba[p + 3]!;
    const luminance = Math.trunc((rgba[p]! * 299 + rgba[p + 1]! * 587 + rgba[p + 2]! * 114) / 1000);
    gray[i] = Math.trunc((luminance * alpha + 255 * (255 - alpha)) / 255);
  }
  return gray;
}

function hubThumbnailSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, 600 / width, 900 / height);
  return { width: Math.max(1, Math.trunc(width * scale)), height: Math.max(1, Math.trunc(height * scale)) };
}

function drawFrame(
  bitmap: ImageBitmap,
  size: { width: number; height: number },
  frame: HubOutputFrame,
  settings: RasterFrameOptions,
): { canvas: OffscreenCanvas; context: OffscreenCanvasRenderingContext2D } {
  const needsRotation = frame.landscape && size.width < size.height;
  const viewWidth = needsRotation ? size.height : size.width;
  const viewHeight = needsRotation ? size.width : size.height;
  const region = frame.region;
  const scale = Math.fround(Math.min(
    Math.fround(viewWidth / (region.right - region.left)),
    Math.fround(viewHeight / (region.bottom - region.top)),
  ));
  const drawWidth = Math.max(1, Math.min(viewWidth, Math.trunc(Math.fround((region.right - region.left) * scale))));
  const drawHeight = Math.max(1, Math.min(viewHeight, Math.trunc(Math.fround((region.bottom - region.top) * scale))));
  const left = Math.floor((viewWidth - drawWidth) / 2), top = Math.floor((viewHeight - drawHeight) / 2);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Browser image canvas could not be created.");
  context.fillStyle = "white"; context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "low";
  if (needsRotation) {
    context.save();
    if (settings.landscapeClockwise) {
      context.translate(size.width, 0);
      context.rotate(Math.PI / 2);
    } else {
      context.translate(0, size.height);
      context.rotate(-Math.PI / 2);
    }
  }
  context.drawImage(bitmap, region.left, region.top, region.right - region.left, region.bottom - region.top,
    left, top, drawWidth, drawHeight);
  if (needsRotation) context.restore();
  return { canvas, context };
}

async function rasterFrames(
  data: Uint8Array,
  size: { width: number; height: number },
  format: string,
  dither: boolean,
  renderAlgorithm: GrayMode,
  options: RasterFrameOptions,
  includeOriginalPreview = false,
): Promise<RasterPage[]> {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") throw new Error("Local image conversion requires a browser with image decoding and canvas rendering in workers.");
  const bitmap = await createImageBitmap(new Blob([copyArrayBuffer(data)]));
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > MAX_INPUT_IMAGE_PIXELS) throw new Error("Image exceeds the safe 16 megapixel decode limit.");
    const needGray = options.panelMode !== "OFF" || options.cropWhiteMargins;
    const sourceGray = needGray ? (() => {
      const sourceCanvas = new OffscreenCanvas(bitmap.width, bitmap.height), sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
      if (!sourceContext) throw new Error("Browser source canvas could not be created.");
      sourceContext.drawImage(bitmap, 0, 0);
      return grayWithWhiteAlpha(sourceContext.getImageData(0, 0, bitmap.width, bitmap.height).data);
    })() : new Uint8Array();
    const thumbSize = hubThumbnailSize(bitmap.width, bitmap.height);
    let thumbnailGray = sourceGray, thumbnailWidth = bitmap.width, thumbnailHeight = bitmap.height;
    if (options.panelMode !== "OFF" && (thumbSize.width !== bitmap.width || thumbSize.height !== bitmap.height)) {
      const thumbnailCanvas = new OffscreenCanvas(thumbSize.width, thumbSize.height), thumbContext = thumbnailCanvas.getContext("2d", { willReadFrequently: true });
      if (!thumbContext) throw new Error("Panel-analysis thumbnail could not be created.");
      thumbContext.imageSmoothingEnabled = true; thumbContext.imageSmoothingQuality = "low";
      thumbContext.drawImage(bitmap, 0, 0, thumbSize.width, thumbSize.height);
      thumbnailGray = grayWithWhiteAlpha(thumbContext.getImageData(0, 0, thumbSize.width, thumbSize.height).data);
      thumbnailWidth = thumbSize.width; thumbnailHeight = thumbSize.height;
    }
    let recoveryCanvas: OffscreenCanvas | null = null;
    let recoveryContext: OffscreenCanvasRenderingContext2D | null = null;
    const recoverInnerPanels = (row: { left: number; top: number; right: number; bottom: number }) => {
      const rowWidth = row.right - row.left, rowHeight = row.bottom - row.top;
      if (rowWidth < 160 || rowHeight < 240 || row.right > bitmap.width || row.bottom > bitmap.height) return null;
      const scale = Math.min(1, 600 / rowWidth, 900 / rowHeight);
      const recoveryWidth = Math.max(1, Math.trunc(rowWidth * scale));
      const recoveryHeight = Math.max(1, Math.trunc(rowHeight * scale));
      if (recoveryWidth < 160 || recoveryHeight < 240) return null;
      if (!recoveryCanvas) {
        recoveryCanvas = new OffscreenCanvas(recoveryWidth, recoveryHeight);
        recoveryContext = recoveryCanvas.getContext("2d", { willReadFrequently: true });
      } else if (recoveryCanvas.width !== recoveryWidth || recoveryCanvas.height !== recoveryHeight) {
        recoveryCanvas.width = recoveryWidth;
        recoveryCanvas.height = recoveryHeight;
        recoveryContext = recoveryCanvas.getContext("2d", { willReadFrequently: true });
      }
      const context = recoveryContext;
      if (!recoveryCanvas || !context) throw new Error("Inner-panel recovery thumbnail could not be created.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "low";
      context.drawImage(bitmap, row.left, row.top, rowWidth, rowHeight,
        0, 0, recoveryWidth, recoveryHeight);
      const recoveryGray = grayWithWhiteAlpha(
        context.getImageData(0, 0, recoveryWidth, recoveryHeight).data,
      );
      const plan = runHubPanelDetection(recoveryGray, recoveryWidth, recoveryHeight, options.rightToLeft, false);
      if (plan.usedFullPageFallback || plan.preserveSingleFrame || plan.regions.length < 2 || plan.regions.length > 6 ||
          !(plan.reason.startsWith("row-first partition") || plan.reason.includes("slanted") || plan.reason.includes("framed components"))) {
        return null;
      }
      return runHubSourceRegions(plan, recoveryWidth, recoveryHeight, rowWidth, rowHeight, 1)
        .map((crop) => ({ ...crop, left: crop.left + row.left, top: crop.top + row.top,
          right: crop.right + row.left, bottom: crop.bottom + row.top }));
    };
    const frames = planHubOutputFrames(sourceGray, bitmap.width, bitmap.height,
      thumbnailGray, thumbnailWidth, thumbnailHeight, size.width, size.height, options, recoverInnerPanels);
    const results: RasterPage[] = [];
    for (let frameIndex = 0; frameIndex < frames.length; frameIndex++) {
      const plannedFrame = frames[frameIndex]!;
      const frame = plannedFrame.trimMode === "none" ? plannedFrame : {
        ...plannedFrame,
        region: plannedFrame.trimMode === "detected-panel"
          ? runHubDetectedPanelTrim(sourceGray, bitmap.width, bitmap.height, plannedFrame.region)
          : trimHubLegacyPageMargins(sourceGray, bitmap.width, plannedFrame.region),
      };
      const rendered = drawFrame(bitmap, size, frame, options);
      const gray = grayFromRgba(rendered.context.getImageData(0, 0, rendered.canvas.width, rendered.canvas.height).data, options.contrast);
      const page = quantizeGray(size.width, size.height, gray, format === "XTC" ? 1 : 2, renderAlgorithm, dither);
      // Rebuild the PNG from the actual quantized result consumed by the XTC writer.
      const depth = format === "XTC" ? 1 : 2, max = depth === 1 ? 1 : 3;
      const pngCanvas = new OffscreenCanvas(size.width, size.height), pngContext = pngCanvas.getContext("2d");
      if (!pngContext) throw new Error("Browser preview canvas could not be created.");
      const output = new Uint8ClampedArray(page.levels.length * 4);
      for (let i = 0; i < page.levels.length; i++) {
        const value = Math.round(page.levels[i]! * 255 / max), p = i * 4;
        output[p] = value; output[p + 1] = value; output[p + 2] = value; output[p + 3] = 255;
      }
      pngContext.putImageData(new ImageData(output, size.width, size.height), 0, 0);
      const png = new Uint8Array(await (await pngCanvas.convertToBlob({ type: "image/png" })).arrayBuffer());
      let originalPreview: Uint8Array | undefined;
      if (includeOriginalPreview && frameIndex === 0) {
        const original = drawFrame(bitmap, size, { region: { left: 0, top: 0, right: bitmap.width, bottom: bitmap.height }, landscape: false, overview: true, trimMode: "none" }, options);
        originalPreview = new Uint8Array(await (await original.canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
      }
      results.push({ page, png, originalPreview });
    }
    return results;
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
  const baseMangaOptions = mangaOptions(req.manga);
  const pages: QuantizedPage[] = [], epubPages: { name: string; bytes: Uint8Array }[] = [], previews: { width: number; height: number; pixels: ArrayBuffer }[] = [];
  let originalPreview: Uint8Array | undefined;
  let pixels = 0;
  for (let i = 0; i < entries.length; i++) {
    const [sourceName, bytes] = entries[i]!;
    const basename = sourceName.substring(sourceName.lastIndexOf("/") + 1).split(".").slice(0, -1).join(".").toLowerCase();
    let sourceOptions: RasterFrameOptions = basename === "cover" || basename === "frontcover" || basename === "folder"
      ? { ...baseMangaOptions, panelMode: "OFF", layout: "PAGED", splitSpreads: false, cropWhiteMargins: false, orientation: "PORTRAIT", overlapPercent: 0 }
      : baseMangaOptions;
    if (i === 0 && sourceOptions.keepChapterFirstPageWhole) {
      sourceOptions = { ...sourceOptions, panelMode: "OFF", splitSpreads: false, cropWhiteMargins: false, layout: "PAGED" };
    }
    const outputFrames = await rasterFrames(bytes, target, req.format, req.dither, req.renderAlgorithm, sourceOptions, i === 0);
    if (i === 0) originalPreview = outputFrames[0]?.originalPreview;
    if (!outputFrames.length) throw new Error("Hub conversion produced no output frames for a source page.");
    for (let frameIndex = 0; frameIndex < outputFrames.length; frameIndex++) {
      const result = outputFrames[frameIndex]!;
      pixels += target.width * target.height;
      if (pixels > MAX_OUTPUT_PIXELS) throw new Error("Book exceeds the 40 megapixel memory limit.");
      if (pages.length >= MAX_OUTPUT_PAGES) throw new Error("Conversion exceeds the 300 output-page limit.");
      pages.push(result.page);
      epubPages.push({ name: sourceName + `#frame-${frameIndex + 1}`, bytes: result.png });
      if (previews.length < 5) previews.push(pagePreview(result.page, req.format === "XTC" ? 1 : 2));
      send({ id: req.id, type: "progress", value: (i + (frameIndex + 1) / outputFrames.length) / entries.length,
        message: outputFrames.length === 1 ? `Rendered source page ${i + 1} of ${entries.length}`
          : `Rendered output page ${pages.length} from source page ${i + 1} of ${entries.length}` });
    }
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
  send({ id: req.id, type: "result", name, mime, bytes: outputBuffer, details: { format: req.format, pageCount: pages.length, width: target.width, height: target.height, previews, originalPreview: originalBuffer } }, [outputBuffer, ...previews.map((p) => p.pixels), ...(originalBuffer ? [originalBuffer] : [])]);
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
