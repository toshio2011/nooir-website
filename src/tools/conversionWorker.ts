import { unzipSync } from "fflate";
import { repackArchive } from "./archiveCompression";
import { writeHubCompatibleCbz, type HubCompatibleCbzPage } from "./cbzWriter";
import { writeHubCompatibleEpub } from "./epubWriter";
import { assertInputSize, assertZipBounds, MAX_INPUT_IMAGE_PIXELS, MAX_OUTPUT_PAGES, MAX_OUTPUT_PIXELS } from "./conversionBounds";
import { readImagePackageFromEpub } from "./epubImages";
import { inspectXtcBook, quantizeGray, writeXtcBook, type GrayMode, type QuantizedPage, type XtcBookChapter } from "./xtc";
import { planHubOutputFrames, trimHubLegacyPageMargins, type HubMangaOptions, type HubOutputFrame } from "./hubGeometry";
import type { SmartCompressionMode } from "./smartCompression";
import { runHubPanelDetection, runHubSourceRegions } from "./hubPanel";
import { compareHubNaturalPageNames, runHubDetectedPanelTrim } from "./hubPanel";
import { recoverHubInnerPanels } from "./hubRecovery";
import { clearJpegExifOrientationInPlace } from "./jpegOrientation";
import { deviceProfiles, type DeviceId } from "../deviceCatalog";
import { renderAndroidCanvasSubset } from "./androidCanvasRaster";
import { decodeAndroidCompatiblePng } from "./androidPngDecode";

type ConvertRequest = { id: string; action: "convert"; file: File; device: string; format: string; title: string; dither: boolean; renderAlgorithm: GrayMode; manga?: Partial<HubMangaOptions>; epubDirectionMode?: "AUTO" | "LTR" | "RTL"; compressionMode?: SmartCompressionMode; pdfTextReflow?: boolean };
type InspectRequest = { id: string; action: "inspect"; file: File };
type Request = ConvertRequest | InspectRequest;
type Reply =
  | { id: string; type: "progress"; value: number; message: string }
  | { id: string; type: "result"; name: string; mime: string; bytes: ArrayBuffer; details: unknown }
  | { id: string; type: "error"; message: string };
const send = (msg: Reply, transfer: Transferable[] = []) => postMessage(msg, transfer);
const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const profiles = Object.fromEntries(deviceProfiles.map(({ id, width, height }) => [id, { width, height }])) as
  Record<DeviceId, { width: number; height: number }>;
function isDeviceId(value: string): value is DeviceId { return Object.hasOwn(profiles, value); }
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
type SourceEntry = { bytes: Uint8Array; chapter: string; cover: boolean; namedCover: boolean };
function isNamedCover(name: string): boolean {
  const filename = name.replace(/\\/g, "/").split("/").pop() ?? name;
  const stem = filename.replace(/\.[^.]*$/, "").replace(/^[0-9]{5}__/, "").toLowerCase();
  return stem === "cover" || stem === "frontcover" || stem === "folder";
}
/** Port of `NooirDesktopCli.withInput` at Hub commit b5edb30235bdf7bb431b03434e708ee856158dbb. */
function archiveSourceEntries(files: Record<string, Uint8Array>, archiveTitle: string): SourceEntry[] {
  return sortedImages(files).map(([rawName, bytes]) => {
    const name = rawName.replace(/\\/g, "/");
    const filename = name.split("/").pop() ?? name;
    const stem = filename.replace(/\.[^.]*$/, "");
    const cover = !name.includes("/") && stem.toLowerCase() === "cover";
    const chapter = cover ? "Cover" : name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : archiveTitle;
    return { bytes, chapter, cover, namedCover: isNamedCover(name) };
  }).sort((a, b) => Number(b.cover) - Number(a.cover));
}
function mimeFor(name: string): string {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : ext === "bmp" ? "image/bmp" : "image/png";
}
function safeName(name: string): string { return name.replace(/[^a-zA-Z0-9_. -]/g, "_"); }
type RasterPage = { page: QuantizedPage; png?: Uint8Array; imageType?: "PNG" | "JPEG"; originalPreview?: Uint8Array; frameIndex: number; frameCount: number };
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

function releaseCanvas(canvas: OffscreenCanvas | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

function hasVerifiedBlinkCanvasSampling(): boolean {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  // Chromium/Blink is byte-identical to the Android API 35 Canvas reference
  // for the traced textured X3 and transparent X4 inputs. iOS Chrome is WebKit
  // and deliberately falls through to the software sampler below.
  return /(?:Chrome|Chromium|Edg|OPR)\//.test(agent) && !/(?:iPhone|iPad|iPod)/.test(agent);
}

type ArchiveImageCandidate = { bytes: Uint8Array; imageType: "PNG" | "JPEG" };
function rgbaRowReader(rgba: Uint8ClampedArray, width: number): (y: number, row: Uint32Array) => void {
  return (y, row) => {
    const start = y * width * 4;
    for (let x = 0; x < width; x++) {
      const p = start + x * 4;
      row[x] = ((rgba[p + 3]! << 24) | (rgba[p]! << 16) | (rgba[p + 1]! << 8) | rgba[p + 2]!) >>> 0;
    }
  };
}

/** Internal Hub adapter. The UI does not expose these experimental modes; default exports stay original. */
async function chooseArchiveImage(
  originalBytes: Uint8Array,
  width: number,
  height: number,
  mode: SmartCompressionMode,
): Promise<ArchiveImageCandidate> {
  const original: ArchiveImageCandidate = { bytes: originalBytes, imageType: "PNG" };
  if (mode === "ORIGINAL") return original;
  const [{ chooseSmartCompression, compareSmartCompressionRows }, { repackPngLosslessly }] = await Promise.all([
    import("./smartCompression"),
    import("./pngLosslessRepack"),
  ]);
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(new Blob([copyArrayBuffer(originalBytes)], { type: "image/png" })); }
  catch { return original; }
  const sourceCanvas = new OffscreenCanvas(width, height);
  const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) { bitmap.close(); releaseCanvas(sourceCanvas); return original; }
  try {
    if (bitmap.width !== width || bitmap.height !== height) return original;
    sourceContext.drawImage(bitmap, 0, 0);
    const sourcePixels = sourceContext.getImageData(0, 0, width, height).data;
    const sourceRows = rgbaRowReader(sourcePixels, width);
    const baselineQuality = { exact: true, psnr: Number.POSITIVE_INFINITY, darkRecall: 1, worstTileMse: 0, alphaMatches: true };
    const baseline = { value: "original", bytes: originalBytes, width, height, quality: baselineQuality };
    const alternatives: Array<{
      value: string;
      bytes: Uint8Array;
      width: number;
      height: number;
      quality: { exact: boolean; psnr: number; darkRecall: number; worstTileMse: number; alphaMatches: boolean };
      imageType: "PNG" | "JPEG";
    }> = [];
    const candidate = async (value: string, bytes: Uint8Array, imageType: "PNG" | "JPEG") => {
      let candidateBitmap: ImageBitmap | undefined;
      let candidateCanvas: OffscreenCanvas | undefined;
      try {
        candidateBitmap = await createImageBitmap(new Blob([copyArrayBuffer(bytes)], { type: imageType === "PNG" ? "image/png" : "image/jpeg" }));
        if (candidateBitmap.width !== width || candidateBitmap.height !== height) return;
        candidateCanvas = new OffscreenCanvas(width, height);
        const context = candidateCanvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(candidateBitmap, 0, 0);
        const candidatePixels = context.getImageData(0, 0, width, height).data;
        alternatives.push({
          value, bytes, width, height,
          quality: compareSmartCompressionRows(width, height, sourceRows, rgbaRowReader(candidatePixels, width)),
          imageType,
        });
      } catch {
        // Hub treats an individual codec failure as an unavailable candidate and keeps trying.
      } finally {
        candidateBitmap?.close();
        releaseCanvas(candidateCanvas);
      }
    };

    try {
      const png = repackPngLosslessly(originalBytes);
      if (png) await candidate("png-lossless", png, "PNG");
    } catch { /* Keep Hub's original if optional PNG repacking fails. */ }
    const qualities = mode === "HIGH" ? [95] : mode === "BALANCED" ? [95, 88] : [95, 88, 78];
    for (const quality of qualities) {
      try {
        const blob = await sourceCanvas.convertToBlob({ type: "image/jpeg", quality: quality / 100 });
        await candidate("jpeg-" + quality, new Uint8Array(await blob.arrayBuffer()), "JPEG");
      } catch { /* Keep Hub's original if an optional JPEG codec fails. */ }
    }
    const selected = chooseSmartCompression(baseline, alternatives, mode);
    const picked = alternatives.find(({ value }) => value === selected.value);
    return picked ? { bytes: picked.bytes, imageType: picked.imageType as "PNG" | "JPEG" } : original;
  } finally {
    bitmap.close();
    releaseCanvas(sourceCanvas);
  }
}

function drawFrame(
  bitmap: ImageBitmap | undefined,
  sourceWidth: number,
  sourceHeight: number,
  size: { width: number; height: number },
  frame: HubOutputFrame,
  settings: RasterFrameOptions,
  androidDecodedRgba?: Uint8ClampedArray,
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
  if (!context) {
    releaseCanvas(canvas);
    throw new Error("Browser image canvas could not be created.");
  }
  try {
    context.fillStyle = "white"; context.fillRect(0, 0, size.width, size.height);
    const isSourceSubset = region.left !== 0 || region.top !== 0 || region.right !== sourceWidth || region.bottom !== sourceHeight;
    const useReferenceSampler = androidDecodedRgba !== undefined || needsRotation || isSourceSubset || !hasVerifiedBlinkCanvasSampling();
    if (useReferenceSampler) {
      // Safari/WebKit and source-subset/rotated draws use the source-derived
      // Android BitmapProc sampler; native drawImage differs at measured ties.
      const cropLeft = androidDecodedRgba ? 0 : Math.max(0, Math.floor(region.left) - 1);
      const cropTop = androidDecodedRgba ? 0 : Math.max(0, Math.floor(region.top) - 1);
      const cropRight = androidDecodedRgba ? sourceWidth : Math.min(sourceWidth, Math.ceil(region.right) + 1);
      const cropBottom = androidDecodedRgba ? sourceHeight : Math.min(sourceHeight, Math.ceil(region.bottom) + 1);
      const cropWidth = cropRight - cropLeft, cropHeight = cropBottom - cropTop;
      const renderFrom = (sourcePixels: Uint8ClampedArray) => {
        const rotation = needsRotation ? (settings.landscapeClockwise ? "clockwise" : "counterclockwise") : "none";
        const rgba = renderAndroidCanvasSubset(sourcePixels, cropWidth, cropHeight, size.width, size.height,
          region, rotation, cropLeft, cropTop, sourceWidth, sourceHeight);
        const output = new ImageData(size.width, size.height);
        output.data.set(rgba);
        context.putImageData(output, 0, 0);
      };
      if (androidDecodedRgba) renderFrom(androidDecodedRgba);
      else {
        if (!bitmap) throw new Error("Browser source bitmap is unavailable for the selected render path.");
        const sourceCanvas = new OffscreenCanvas(cropWidth, cropHeight);
        const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
        try {
          if (!sourceContext) throw new Error("Deterministic source pixel buffer could not be created.");
          sourceContext.drawImage(bitmap, cropLeft, cropTop, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
          renderFrom(sourceContext.getImageData(0, 0, cropWidth, cropHeight).data);
        } finally { releaseCanvas(sourceCanvas); }
      }
    } else {
      if (!bitmap) throw new Error("Browser source bitmap is unavailable for the selected render path.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "low";
      context.drawImage(bitmap, region.left, region.top, region.right - region.left, region.bottom - region.top,
        left, top, drawWidth, drawHeight);
    }
    return { canvas, context };
  } catch (error) {
    releaseCanvas(canvas);
    throw error;
  }
}

async function* rasterFrames(
  data: Uint8Array,
  size: { width: number; height: number },
  format: string,
  dither: boolean,
  renderAlgorithm: GrayMode,
  options: RasterFrameOptions,
  includeOriginalPreview = false,
  includeArchivePage = false,
  compressionMode: SmartCompressionMode = "ORIGINAL",
): AsyncGenerator<RasterPage> {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") throw new Error("Local image conversion requires a browser with image decoding and canvas rendering in workers.");
  // Android BitmapFactory keeps the stored pixel matrix. Browser engines can
  // still honor EXIF despite imageOrientation:"none", so neutralize only the
  // EXIF orientation value before decoding; compressed image data is unchanged.
  const decodedPng = decodeAndroidCompatiblePng(data);
  const skipBitmapForDirectRgba = decodedPng !== null && options.panelMode === "OFF" && !options.cropWhiteMargins;
  let bitmap: ImageBitmap | undefined;
  if (!skipBitmapForDirectRgba) {
    const browserInput = copyArrayBuffer(data);
    if (!decodedPng) clearJpegExifOrientationInPlace(new Uint8Array(browserInput));
    bitmap = await createImageBitmap(new Blob([browserInput]));
  }
  try {
    const sourceWidth = decodedPng?.width ?? bitmap?.width ?? 0;
    const sourceHeight = decodedPng?.height ?? bitmap?.height ?? 0;
    if (!sourceWidth || !sourceHeight || sourceWidth * sourceHeight > MAX_INPUT_IMAGE_PIXELS) throw new Error("Image exceeds the safe 16 megapixel decode limit.");
    if (decodedPng && bitmap && (decodedPng.width !== bitmap.width || decodedPng.height !== bitmap.height)) throw new Error("PNG decoder dimensions disagree with the browser decoder.");
    const androidDecodedRgba = decodedPng?.rgba;
    const needGray = options.panelMode !== "OFF" || options.cropWhiteMargins;
    const sourceGray = needGray ? (() => {
      if (androidDecodedRgba) return grayWithWhiteAlpha(androidDecodedRgba);
      if (!bitmap) throw new Error("Browser source bitmap is unavailable for panel analysis.");
      const sourceCanvas = new OffscreenCanvas(bitmap.width, bitmap.height), sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
      try {
        if (!sourceContext) throw new Error("Browser source canvas could not be created.");
        sourceContext.drawImage(bitmap, 0, 0);
        return grayWithWhiteAlpha(sourceContext.getImageData(0, 0, bitmap.width, bitmap.height).data);
      } finally { releaseCanvas(sourceCanvas); }
    })() : new Uint8Array();
    const thumbSize = hubThumbnailSize(sourceWidth, sourceHeight);
    let thumbnailGray = sourceGray, thumbnailWidth = sourceWidth, thumbnailHeight = sourceHeight;
    if (options.panelMode !== "OFF" && (thumbSize.width !== sourceWidth || thumbSize.height !== sourceHeight)) {
      if (!bitmap) throw new Error("Panel analysis requires the browser source bitmap.");
      const thumbnailCanvas = new OffscreenCanvas(thumbSize.width, thumbSize.height), thumbContext = thumbnailCanvas.getContext("2d", { willReadFrequently: true });
      try {
        if (!thumbContext) throw new Error("Panel-analysis thumbnail could not be created.");
        thumbContext.imageSmoothingEnabled = true; thumbContext.imageSmoothingQuality = "low";
        thumbContext.drawImage(bitmap, 0, 0, thumbSize.width, thumbSize.height);
        thumbnailGray = grayWithWhiteAlpha(thumbContext.getImageData(0, 0, thumbSize.width, thumbSize.height).data);
        thumbnailWidth = thumbSize.width; thumbnailHeight = thumbSize.height;
      } finally { releaseCanvas(thumbnailCanvas); }
    }
    let recoveryCanvas: OffscreenCanvas | undefined;
    const recoverInnerPanels = (row: { left: number; top: number; right: number; bottom: number }) => {
      if (!bitmap) return null;
      const recovery = recoverHubInnerPanels(bitmap, row, options.rightToLeft, recoveryCanvas);
      if (!recovery) return null;
      recoveryCanvas = recovery.thumbnail.canvas;
      return recovery.sourceRegions;
    };
    let frames: HubOutputFrame[];
    try {
      frames = planHubOutputFrames(sourceGray, sourceWidth, sourceHeight,
        thumbnailGray, thumbnailWidth, thumbnailHeight, size.width, size.height, options, recoverInnerPanels);
    } finally {
      releaseCanvas(recoveryCanvas);
      recoveryCanvas = undefined;
    }
    for (let frameIndex = 0; frameIndex < frames.length; frameIndex++) {
      const plannedFrame = frames[frameIndex]!;
      const frame = plannedFrame.trimMode === "none" ? plannedFrame : {
        ...plannedFrame,
        region: plannedFrame.trimMode === "detected-panel"
          ? runHubDetectedPanelTrim(sourceGray, sourceWidth, sourceHeight, plannedFrame.region)
          : trimHubLegacyPageMargins(sourceGray, sourceWidth, plannedFrame.region),
      };
      const rendered = drawFrame(bitmap, sourceWidth, sourceHeight, size, frame, options, androidDecodedRgba);
      let rasterPage: RasterPage;
      try {
        const gray = grayFromRgba(rendered.context.getImageData(0, 0, rendered.canvas.width, rendered.canvas.height).data, options.contrast);
        const page = quantizeGray(size.width, size.height, gray, format === "XTC" ? 1 : 2, renderAlgorithm, dither);
        // Rebuild the PNG from the actual quantized result consumed by the XTC writer.
        const depth = format === "XTC" ? 1 : 2, max = depth === 1 ? 1 : 3;
        let png: Uint8Array | undefined;
        let imageType: "PNG" | "JPEG" = "PNG";
        if (includeArchivePage) {
          const pngCanvas = new OffscreenCanvas(size.width, size.height), pngContext = pngCanvas.getContext("2d");
          try {
            if (!pngContext) throw new Error("Browser archive canvas could not be created.");
            const output = new Uint8ClampedArray(page.levels.length * 4);
            for (let i = 0; i < page.levels.length; i++) {
              const value = Math.round(page.levels[i]! * 255 / max), p = i * 4;
              output[p] = value; output[p + 1] = value; output[p + 2] = value; output[p + 3] = 255;
            }
            pngContext.putImageData(new ImageData(output, size.width, size.height), 0, 0);
            png = new Uint8Array(await (await pngCanvas.convertToBlob({ type: "image/png" })).arrayBuffer());
          } finally { releaseCanvas(pngCanvas); }
          if (png && compressionMode !== "ORIGINAL") {
            const optimized = await chooseArchiveImage(png, size.width, size.height, compressionMode);
            png = optimized.bytes;
            imageType = optimized.imageType;
          }
        }
        let originalPreview: Uint8Array | undefined;
        if (includeOriginalPreview && frameIndex === 0) {
          const original = drawFrame(bitmap, sourceWidth, sourceHeight, size, { region: { left: 0, top: 0, right: sourceWidth, bottom: sourceHeight }, landscape: false, overview: true, trimMode: "none" }, options, androidDecodedRgba);
          try { originalPreview = new Uint8Array(await (await original.canvas.convertToBlob({ type: "image/png" })).arrayBuffer()); }
          finally { releaseCanvas(original.canvas); }
        }
        rasterPage = { page, png, imageType, originalPreview, frameIndex, frameCount: frames.length };
      } finally { releaseCanvas(rendered.canvas); }
      yield rasterPage;
    }
  } finally { bitmap?.close(); }
}
async function openPdfStream(data: Uint8Array, size: { width: number; height: number }, id: string) {
  const { openPdfPageStream } = await import("./pdfProcessor");
  return openPdfPageStream(data, size, (value, message) => send({ id, type: "progress", value, message }));
}
function pagePreview(page: QuantizedPage, depth: number): { width: number; height: number; pixels: ArrayBuffer } {
  const copy = page.levels.slice();
  return { width: page.width, height: page.height, pixels: copy.buffer };
}
async function convert(req: ConvertRequest): Promise<void> {
  assertInputSize(req.file.size);
  const deviceId = req.device;
  if (!isDeviceId(deviceId)) throw new Error("Choose a Nooir Hub device profile.");
  const target = profiles[deviceId];
  if (!["XTC", "XTCH", "CBZ", "EPUB2", "EPUB3", "COMPRESS"].includes(req.format)) throw new Error("This output format is not available.");
  const compressionMode: SmartCompressionMode = req.compressionMode ?? "ORIGINAL";
  if (!["ORIGINAL", "HIGH", "BALANCED", "SMALL"].includes(compressionMode)) throw new Error("Unsupported experimental compression mode.");
  if (req.format === "COMPRESS" && !/\.(epub|cbz|zip)$/i.test(req.file.name)) {
    throw new Error("Compression only accepts ZIP, CBZ or EPUB archives; loose images and PDFs cannot be repacked.");
  }
  const input = new Uint8Array(await req.file.arrayBuffer());
  const imageInput = isImage(req.file.name);
  const epubInput = /\.epub$/i.test(req.file.name);
  const pdfInput = /\.pdf$/i.test(req.file.name);
  const inputTitle = req.file.name.replace(/\.[^.]+$/, "");
  if (req.pdfTextReflow && pdfInput) {
    if (req.format !== "EPUB2" && req.format !== "EPUB3") throw new Error("PDF text reflow is available for EPUB 2 or EPUB 3 output.");
    const { openPdfTextLayoutStream } = await import("./pdfReflowProcessor");
    const { createPdfTextReflowEpub } = await import("./pdfReflowEpub");
    const stream = await openPdfTextLayoutStream(input, { renderFallbackPages: true });
    const pages = [];
    let preservedPageCount = 0;
    for await (const page of stream.pages) {
      pages.push(page);
      if (page.fallbackImage) preservedPageCount++;
      const message = page.fallbackImage
        ? `Preserved PDF page ${page.pageNumber} as an image (${page.fallbackReason ?? "complex content"})`
        : `Analyzed text on PDF page ${page.pageNumber} of ${stream.pageCount}`;
      send({ id: req.id, type: "progress", value: page.pageNumber / stream.pageCount, message });
      await yieldToUi();
    }
    const title = req.title.trim() || stream.metadata.title || inputTitle;
    const bytes = createPdfTextReflowEpub(pages, { title, author: stream.metadata.author }, req.format);
    const buffer = copyArrayBuffer(bytes);
    send({ id: req.id, type: "result", name: safeName(title) + ".epub", mime: "application/epub+zip", bytes: buffer, details: { format: req.format, pageCount: stream.pageCount, reflow: true, preservedPageCount } }, [buffer]);
    return;
  }
  if (pdfInput && req.format === "COMPRESS") throw new Error("PDF input cannot use ZIP compression-only. Choose XTC, XTCH, EPUB or CBZ.");
  let files: Record<string, Uint8Array> = {};
  let entries: SourceEntry[] | undefined;
  let sourceMetadata: ReturnType<typeof readImagePackageFromEpub>["metadata"] = {};
  let pdfPageStream: Awaited<ReturnType<typeof openPdfStream>> | undefined;
  if (imageInput) {
    files = { [req.file.name]: input };
    entries = [{ bytes: input, chapter: inputTitle, cover: false, namedCover: isNamedCover(req.file.name) }];
  }
  else if (epubInput) {
    assertZipBounds(input);
    if (req.format === "COMPRESS") {
      send({ id: req.id, type: "progress", value: 0.1, message: "Archive bounds checked; preparing local expansion" });
      await yieldToUi();
      send({ id: req.id, type: "progress", value: 0.25, message: "Expanding archive members locally" });
      await yieldToUi();
    }
    files = unzipSync(input);
    if (req.format !== "COMPRESS") {
      const book = readImagePackageFromEpub(files);
      sourceMetadata = book.metadata;
      entries = book.pages.map(({ bytes, chapter, cover }) => ({ bytes, chapter, cover: cover ?? false, namedCover: false }));
    }
  }
  else if (pdfInput) {
    pdfPageStream = await openPdfStream(input, target, req.id);
  }
  else {
    if (!/\.(zip|cbz)$/i.test(req.file.name)) throw new Error("This browser build accepts images, image-led EPUBs, PDFs, CBZ and image ZIP archives.");
    assertZipBounds(input);
    if (req.format === "COMPRESS") {
      send({ id: req.id, type: "progress", value: 0.1, message: "Archive bounds checked; preparing local expansion" });
      await yieldToUi();
      send({ id: req.id, type: "progress", value: 0.25, message: "Expanding archive members locally" });
      await yieldToUi();
    }
    files = unzipSync(input); entries = archiveSourceEntries(files, inputTitle);
  }
  const title = req.title.trim() || sourceMetadata.title || pdfPageStream?.metadata.title || inputTitle;
  if (req.format === "COMPRESS") {
    send({ id: req.id, type: "progress", value: 0.75, message: "Repacking archive members locally" });
    await yieldToUi();
    const result = repackArchive(input, files, req.file.name, title);
    const buffer = copyArrayBuffer(result.bytes);
    send({ id: req.id, type: "result", name: result.name, mime: result.mime, bytes: buffer, details: result.details }, [buffer]);
    return;
  }
  entries ??= [];
  const inputPageCount = pdfPageStream?.pageCount ?? entries.length;
  if (!inputPageCount) throw new Error("No supported raster images were found in the archive.");
  if (inputPageCount > MAX_OUTPUT_PAGES) throw new Error("Archive contains more than 300 pages; split it into smaller books.");
  if (req.format === "XTCH" && target.height % 8) throw new Error("Selected profile height is incompatible with XTCH.");
  if (req.epubDirectionMode !== undefined && !["AUTO", "LTR", "RTL"].includes(req.epubDirectionMode)) throw new Error("Unsupported EPUB reading direction mode.");
  const baseMangaOptions = mangaOptions(req.manga);
  const effectiveMangaOptions = epubInput && sourceMetadata.rightToLeft !== undefined
    ? { ...baseMangaOptions, rightToLeft: req.epubDirectionMode === "RTL" ? true : req.epubDirectionMode === "LTR" ? false : sourceMetadata.rightToLeft }
    : baseMangaOptions;
  const pages: QuantizedPage[] = [], archivePages: HubCompatibleCbzPage[] = [], previews: { width: number; height: number; pixels: ArrayBuffer }[] = [];
  const writesXtc = req.format === "XTC" || req.format === "XTCH";
  const writesImageArchive = req.format === "EPUB" || req.format === "EPUB2" || req.format === "EPUB3" || req.format === "CBZ";
  if (compressionMode !== "ORIGINAL" && !writesImageArchive) throw new Error("Experimental smart compression is only valid for CBZ and EPUB output.");
  let originalPreview: Uint8Array | undefined;
  let pixels = 0, outputPageCount = 0;
  const sourceEntries: AsyncGenerator<SourceEntry> = pdfPageStream
    ? (async function* (): AsyncGenerator<SourceEntry> {
      for await (const [, bytes] of pdfPageStream!.pages) yield {
        bytes, chapter: inputTitle, cover: false, namedCover: false,
      };
    })()
    : (async function* (): AsyncGenerator<SourceEntry> {
      for (const entry of entries!) yield entry;
    })();
  let sourceIndex = 0;
  let lastNonCoverChapter: string | null = null;
  const xtcChapters: XtcBookChapter[] = [];
  let xtcCoverPage: number | null = null;
  for await (const source of sourceEntries) {
    const { bytes, chapter, cover } = source;
    const i = sourceIndex++;
    const sourceOutputStart = outputPageCount;
    const firstChapterPage = !cover && chapter !== lastNonCoverChapter;
    if (!cover) lastNonCoverChapter = chapter;
    let sourceOptions: RasterFrameOptions = source.namedCover
      ? { ...effectiveMangaOptions, panelMode: "OFF", layout: "PAGED", splitSpreads: false, cropWhiteMargins: false, orientation: "PORTRAIT", overlapPercent: 0 }
      : effectiveMangaOptions;
    if (firstChapterPage && sourceOptions.keepChapterFirstPageWhole) {
      sourceOptions = { ...sourceOptions, panelMode: "OFF", splitSpreads: false, cropWhiteMargins: false, layout: "PAGED" };
    }
    let framesRendered = 0;
    for await (const result of rasterFrames(bytes, target, req.format, req.dither,
      req.renderAlgorithm, sourceOptions, i === 0, writesImageArchive, compressionMode)) {
      framesRendered++;
      if (i === 0 && result.frameIndex === 0) originalPreview = result.originalPreview;
      pixels += target.width * target.height;
      if (pixels > MAX_OUTPUT_PIXELS) throw new Error("Book exceeds the 40 megapixel memory limit.");
      outputPageCount++;
      if (outputPageCount > MAX_OUTPUT_PAGES) throw new Error("Conversion exceeds the 300 output-page limit.");
      if (writesXtc) pages.push(result.page);
      if (writesImageArchive) {
        if (!result.png) throw new Error("Archive page image could not be encoded.");
        archivePages.push({ chapter, bytes: result.png, width: target.width, height: target.height, imageType: result.imageType ?? "PNG", isCover: cover && result.frameIndex === 0 });
      }
      if (previews.length < 5) previews.push(pagePreview(result.page, req.format === "XTC" ? 1 : 2));
      send({ id: req.id, type: "progress", value: (i + (result.frameIndex + 1) / result.frameCount) / inputPageCount,
        message: result.frameCount === 1 ? `Rendered source page ${i + 1} of ${inputPageCount}`
          : `Rendered output page ${outputPageCount} from source page ${i + 1} of ${inputPageCount}` });
    }
    if (!framesRendered) throw new Error("Hub conversion produced no output frames for a source page.");
    if (writesXtc && epubInput) {
      if (cover && xtcCoverPage === null) xtcCoverPage = sourceOutputStart;
      else if (!cover && outputPageCount > sourceOutputStart) {
        const lastPage = outputPageCount - 1;
        const previous = xtcChapters.at(-1);
        if (previous?.name === chapter && previous.lastPage + 1 === sourceOutputStart) previous.lastPage = lastPage;
        else xtcChapters.push({ name: chapter, firstPage: sourceOutputStart, lastPage });
      }
    }
  }
  let output: Uint8Array, name: string, mime: string;
  const safe = safeName(title);
  const archiveMetadata = {
    title, author: sourceMetadata.author ?? pdfPageStream?.metadata.author, description: sourceMetadata.description,
    publisher: sourceMetadata.publisher, rights: sourceMetadata.rights, genres: sourceMetadata.genres,
    series: title, language: sourceMetadata.language ?? "en",
    direction: effectiveMangaOptions.rightToLeft ? "RIGHT_TO_LEFT" as const : "LEFT_TO_RIGHT" as const,
  };
  if (req.format === "XTC" || req.format === "XTCH") {
    output = writeXtcBook(req.format, pages, title, epubInput || pdfInput ? 0 : undefined, {
      author: epubInput ? sourceMetadata.author : pdfPageStream?.metadata.author,
      coverPage: epubInput ? xtcCoverPage : pdfInput ? 0 : undefined,
      direction: pdfInput ? "LTR" : effectiveMangaOptions.rightToLeft ? "RTL" : "LTR",
      chapters: epubInput ? xtcChapters : pdfInput ? [{ name: "PDF", firstPage: 0, lastPage: pages.length - 1 }] : [],
    });
    name = safe + "." + req.format.toLowerCase(); mime = "application/octet-stream";
  } else if (req.format === "CBZ") {
    output = writeHubCompatibleCbz(archivePages, archiveMetadata);
    name = safe + ".cbz"; mime = "application/vnd.comicbook+zip";
  } else {
    output = writeHubCompatibleEpub(archivePages, archiveMetadata, req.format === "EPUB2" ? "EPUB2" : "EPUB3");
    name = safe + ".epub"; mime = "application/epub+zip";
  }
  const outputBuffer = copyArrayBuffer(output);
  const originalBuffer = originalPreview ? copyArrayBuffer(originalPreview) : undefined;
  send({ id: req.id, type: "result", name, mime, bytes: outputBuffer, details: { format: req.format, pageCount: outputPageCount, width: target.width, height: target.height, previews, originalPreview: originalBuffer } }, [outputBuffer, ...previews.map((p) => p.pixels), ...(originalBuffer ? [originalBuffer] : [])]);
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
