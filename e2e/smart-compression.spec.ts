import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { unzipSync, zipSync } from "fflate";
import { deviceProfiles } from "../src/deviceCatalog";
import type { HubMangaOptions } from "../src/tools/hubGeometry";
import { encodeXtcPage, inspectXtcBook, quantizeGray } from "../src/tools/xtc";
import type * as Compression from "../src/tools/smartCompression";

type CandidateGolden = {
  name: string;
  imageType: "PNG" | "JPEG";
  sha256: string;
  byteLength: number;
  quality: { exact: boolean; psnr: number | "Infinity"; darkRecall: number; worstTileMse: number; alphaMatches: boolean };
  levels: Array<{ level: number; javaRawDeflateBytes: number; fflateRawDeflateBytes: number }>;
};
type Golden = {
  hubCommit: string;
  androidApi: number;
  width: number;
  height: number;
  candidates: CandidateGolden[];
  choices: Array<{ mode: "ORIGINAL" | "HIGH" | "BALANCED" | "SMALL"; selected: string }>;
  archiveSizes: Array<{
    mode: "ORIGINAL" | "HIGH" | "BALANCED" | "SMALL";
    format: "CBZ" | "EPUB" | "EPUB2";
    totalBytes: number;
    imageType: "PNG" | "JPEG";
    imageSha256: string;
    entries: Array<{ name: string; byteLength: number; sha256: string }>;
  }>;
};

const candidateGroups = [
  "hub-smart-compression-android-v1", "hub-smart-compression-alpha-v1", "hub-smart-compression-line-art-v1",
  "hub-smart-compression-x4-v1", "hub-smart-compression-x3-v1",
].map((directory) => {
  const golden = JSON.parse(readFileSync(new URL(`../tests/fixtures/${directory}/hub-android-candidates-v1.json`, import.meta.url), "utf8")) as Golden;
  const fixtures = golden.candidates.map((candidate) => {
    const extension = candidate.imageType === "PNG" ? "png" : "jpg";
    const bytes = readFileSync(new URL(`../tests/fixtures/${directory}/${candidate.name}.${extension}`, import.meta.url));
    expect(bytes.byteLength, `${directory}/${candidate.name}`).toBe(candidate.byteLength);
    expect(createHash("sha256").update(bytes).digest("hex"), `${directory}/${candidate.name}`).toBe(candidate.sha256);
    return { name: candidate.name, bytes: bytes.toString("base64"), quality: candidate.quality };
  });
  return { directory, golden, fixtures };
});

async function compareAndroidPagePixels(
  page: Page,
  encodedPage: Uint8Array,
  androidLevels: Uint8Array,
  imageType: "PNG" | "JPEG",
) {
  return page.evaluate(async ({ pageBase64, levelsBase64, imageType }) => {
    const pageBytes = Uint8Array.from(atob(pageBase64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([pageBytes], { type: imageType === "JPEG" ? "image/jpeg" : "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Worker compression output could not be decoded.");
      context.drawImage(bitmap, 0, 0);
      const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const levels = Uint8Array.from(atob(levelsBase64), (character) => character.charCodeAt(0));
      let differingPixels = 0;
      for (let i = 0; i < levels.length; i++) {
        const gray = levels[i]! * 85, offset = i * 4;
        if (rgba[offset] !== gray || rgba[offset + 1] !== gray || rgba[offset + 2] !== gray || rgba[offset + 3] !== 255) differingPixels++;
      }
      return { width: canvas.width, height: canvas.height, differingPixels };
    } finally { bitmap.close(); }
  }, {
    pageBase64: Buffer.from(encodedPage).toString("base64"),
    levelsBase64: Buffer.from(androidLevels).toString("base64"),
    imageType,
  });
}

async function measureAndroidCompressionQuality(
  page: Page,
  encodedPage: Uint8Array,
  androidLevels: Uint8Array,
  imageType: "PNG" | "JPEG",
  mode: Compression.SmartCompressionMode,
) {
  return page.evaluate(async ({ pageBase64, levelsBase64, imageType, mode }) => {
    const loadModule = new Function("path", "return import(path)") as (path: string) => Promise<unknown>;
    const { compareSmartCompressionRows, acceptsSmartCompressionQuality } = await loadModule("/src/tools/smartCompression.ts") as typeof import("../src/tools/smartCompression");
    const pageBytes = Uint8Array.from(atob(pageBase64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([pageBytes], { type: imageType === "JPEG" ? "image/jpeg" : "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Compression quality canvas is unavailable.");
      context.drawImage(bitmap, 0, 0);
      const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const levels = Uint8Array.from(atob(levelsBase64), (character) => character.charCodeAt(0));
      const originalRows = (y: number, row: Uint32Array) => {
        for (let x = 0; x < canvas.width; x++) {
          const gray = levels[y * canvas.width + x]! * 85;
          row[x] = (0xff000000 | (gray << 16) | (gray << 8) | gray) >>> 0;
        }
      };
      const candidateRows = (y: number, row: Uint32Array) => {
        for (let x = 0; x < canvas.width; x++) {
          const p = (y * canvas.width + x) * 4;
          row[x] = ((rgba[p + 3]! << 24) | (rgba[p]! << 16) | (rgba[p + 1]! << 8) | rgba[p + 2]!) >>> 0;
        }
      };
      const quality = compareSmartCompressionRows(canvas.width, canvas.height, originalRows, candidateRows);
      return { width: canvas.width, height: canvas.height, accepted: acceptsSmartCompressionQuality(quality, mode), quality };
    } finally { bitmap.close(); }
  }, {
    pageBase64: Buffer.from(encodedPage).toString("base64"),
    levelsBase64: Buffer.from(androidLevels).toString("base64"),
    imageType,
    mode,
  });
}

async function runWorkerCompressionPage(
  page: Page,
  request: {
    source: Buffer;
    device: string;
    format: "CBZ" | "EPUB2" | "EPUB3";
    title: string;
    dither: boolean;
    renderAlgorithm: string;
    compressionMode: Compression.SmartCompressionMode;
    manga?: Partial<HubMangaOptions>;
  },
) {
  const result = await page.evaluate(async ({ sourceBase64, device, format, title, dither, renderAlgorithm, compressionMode, manga }) => {
    const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
    const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
    try {
      const response = await new Promise<{
        type: string;
        bytes?: ArrayBuffer;
        details?: { format: string; pageCount: number; width: number; height: number };
        message?: string;
      }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Compression worker timed out.")), 30_000);
        worker.onmessage = (event: MessageEvent) => {
          if (event.data.type === "progress") return;
          window.clearTimeout(timeout);
          resolve(event.data);
        };
        worker.onerror = (event) => {
          window.clearTimeout(timeout);
          reject(new Error(event.message));
        };
        worker.postMessage({
          id: `android-${device}-${renderAlgorithm}-${compressionMode}-${format}`,
          action: "convert",
          file: new File([sourceBytes], "original.png", { type: "image/png" }),
          device, format, title, dither, renderAlgorithm, compressionMode, manga,
        });
      });
      if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "Worker did not return a page archive.");
      return {
        archiveBase64: btoa(Array.from(new Uint8Array(response.bytes), (byte) => String.fromCharCode(byte)).join("")),
        details: response.details,
      };
    } finally { worker.terminate(); }
  }, {
    sourceBase64: request.source.toString("base64"),
    device: request.device,
    format: request.format,
    title: request.title,
    dither: request.dither,
    renderAlgorithm: request.renderAlgorithm,
    compressionMode: request.compressionMode,
    manga: request.manga,
  });

  if (!result.details) throw new Error("Compression worker omitted page details.");
  const archiveBytes = Buffer.from(result.archiveBase64, "base64");
  const archive = unzipSync(archiveBytes);
  const image = Object.entries(archive).find(([name]) => /p00001\.(png|jpg)$/i.test(name));
  if (!image) throw new Error("Compression worker archive omitted page 1.");
  const pageImages = Object.keys(archive).filter((name) => request.format === "CBZ"
    ? /^pages\/p\d+\.(png|jpg)$/i.test(name)
    : /^OEBPS\/images\/p\d+\.(png|jpg)$/i.test(name));
  expect(pageImages).toHaveLength(result.details.pageCount);
  if (request.format === "CBZ") {
    expect(Object.keys(archive)).toEqual([...pageImages, "ComicInfo.xml", "nooir-metadata.json"]);
    expect(new TextDecoder().decode(archive["ComicInfo.xml"])).toContain(`<PageCount>${result.details.pageCount}</PageCount>`);
    expect(JSON.parse(new TextDecoder().decode(archive["nooir-metadata.json"]))).toMatchObject({ title: request.title });
  } else {
    const view = new DataView(archiveBytes.buffer, archiveBytes.byteOffset, archiveBytes.byteLength);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(8, true)).toBe(0);
    const nameLength = view.getUint16(26, true), extraLength = view.getUint16(28, true);
    expect(archiveBytes.subarray(30, 30 + nameLength).toString("utf8")).toBe("mimetype");
    expect(new TextDecoder().decode(archive["mimetype"])).toBe("application/epub+zip");
    expect(Object.hasOwn(archive, "META-INF/container.xml")).toBe(true);
    const packageDocument = new TextDecoder().decode(archive["OEBPS/package.opf"]);
    expect(packageDocument).toContain("images/p00001.");
    expect(packageDocument).toContain('<itemref idref="p1"/>');
    const pageDocument = new TextDecoder().decode(archive["OEBPS/text/p00001.xhtml"]);
    expect(pageDocument).toContain("images/p00001.");
    if (request.format === "EPUB2") expect(Object.hasOwn(archive, "OEBPS/toc.ncx")).toBe(true);
    else {
      expect(Object.hasOwn(archive, "OEBPS/nav.xhtml")).toBe(true);
      expect(Object.hasOwn(archive, "META-INF/nooir-metadata.json")).toBe(true);
    }
    expect(extraLength).toBe(0);
  }
  return {
    details: result.details,
    page: image[1],
    imageType: image[0].endsWith(".jpg") ? "JPEG" as const : "PNG" as const,
    pages: pageImages.map((name) => ({
      page: archive[name]!, imageType: name.endsWith(".jpg") ? "JPEG" as const : "PNG" as const,
    })),
  };
}

async function runWorkerXtcPage(
  page: Page,
  request: { source: Buffer; format: "XTC" | "XTCH"; title: string; renderAlgorithm: string; dither: boolean },
) {
  const result = await page.evaluate(async ({ sourceBase64, format, title, renderAlgorithm, dither }) => {
    const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
    const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
    try {
      const response = await new Promise<{
        type: string; bytes?: ArrayBuffer; details?: { originalPreview?: ArrayBuffer }; message?: string;
      }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("XTC worker timed out.")), 30_000);
        worker.onmessage = (event: MessageEvent) => {
          if (event.data.type === "progress") return;
          window.clearTimeout(timeout);
          resolve(event.data);
        };
        worker.onerror = (event) => { window.clearTimeout(timeout); reject(new Error(event.message)); };
        worker.postMessage({
          id: `x4pro-${format}-${renderAlgorithm}`, action: "convert",
          file: new File([sourceBytes], "original.png", { type: "image/png" }),
          device: "x4pro", format, title, dither, renderAlgorithm,
          compressionMode: "ORIGINAL",
        });
      });
      if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "XTC worker returned no output.");
      return {
        bytesBase64: btoa(Array.from(new Uint8Array(response.bytes), (byte) => String.fromCharCode(byte)).join("")),
        originalPreviewBase64: response.details?.originalPreview
          ? btoa(Array.from(new Uint8Array(response.details.originalPreview), (byte) => String.fromCharCode(byte)).join(""))
          : null,
      };
    } finally { worker.terminate(); }
  }, {
    sourceBase64: request.source.toString("base64"), format: request.format, title: request.title,
    renderAlgorithm: request.renderAlgorithm, dither: request.dither,
  });
  const bytes = Buffer.from(result.bytesBase64, "base64");
  return {
    inspection: inspectXtcBook(bytes), bytes,
    originalPreview: result.originalPreviewBase64 ? Buffer.from(result.originalPreviewBase64, "base64") : null,
  };
}

function decodeAndroidXtchBook(book: Uint8Array): Uint8Array[] {
  const view = new DataView(book.buffer, book.byteOffset, book.byteLength);
  const pageCount = view.getUint16(6, true), table = Number(view.getBigUint64(24, true));
  const levels: Uint8Array[] = [];
  const grayMap = [3, 1, 2, 0] as const;
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const entry = table + pageIndex * 16;
    const offset = Number(view.getBigUint64(entry, true)), length = view.getUint32(entry + 8, true);
    const width = view.getUint16(entry + 12, true), height = view.getUint16(entry + 14, true);
    const page = book.subarray(offset, offset + length), columnBytes = Math.ceil(height / 8), plane = width * columnBytes;
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const at = 22 + (width - 1 - x) * columnBytes + (y >> 3), mask = 0x80 >>> (y % 8);
      const packed = ((page[at]! & mask) ? 2 : 0) | ((page[at + plane]! & mask) ? 1 : 0);
      pixels[y * width + x] = grayMap.indexOf(packed as (typeof grayMap)[number]);
    }
    levels.push(pixels);
  }
  return levels;
}

const browserArchiveGoldenPath = new URL("../tests/fixtures/hub-smart-compression-chromium-archives-v1.json", import.meta.url);
const updateBrowserArchiveGolden = process.env.UPDATE_HUB_COMPRESSION_BROWSER_GOLDENS === "true";
const browserArchiveGolden = updateBrowserArchiveGolden ? null : JSON.parse(readFileSync(browserArchiveGoldenPath, "utf8")) as {
  hubCommit: string;
  cases: Array<{ fixture: string; mode: string; format: string; browserBytes: number; androidBytes: number; deltaBytes: number }>;
};
const updateWorkerSizeGolden = process.env.UPDATE_HUB_WORKER_SIZE_GOLDENS === "true";

test("Browser decodes Hub Android candidates and preserves mode decisions", async ({ page }) => {
  await page.goto("/");
  for (const group of candidateGroups) {
    const { golden, fixtures, directory } = group;
    const actual = await page.evaluate(async ({ fixtures, width, height }) => {
      const compressionModulePath = "/src/tools/smartCompression.ts";
      const { compareSmartCompressionRows, chooseSmartCompression } = await import(compressionModulePath) as typeof Compression;
      const decoded: Array<{ name: string; bytes: Uint8Array; pixels: Uint32Array; quality?: ReturnType<typeof compareSmartCompressionRows> }> = [];
      for (const fixture of fixtures) {
        const binary = atob(fixture.bytes);
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes]));
        if (bitmap.width !== width || bitmap.height !== height) throw new Error(`${fixture.name} decoded at the wrong dimensions`);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Browser canvas is unavailable");
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        const rgba = context.getImageData(0, 0, width, height).data;
        const pixels = new Uint32Array(width * height);
        for (let index = 0; index < pixels.length; index += 1) {
          const offset = index * 4;
          pixels[index] = (((rgba[offset + 3]! << 24) | (rgba[offset]! << 16) | (rgba[offset + 1]! << 8) | rgba[offset + 2]!) >>> 0);
        }
        decoded.push({ name: fixture.name, bytes, pixels });
      }
      const source = decoded[0]!;
      const rowReader = (pixels: Uint32Array) => (y: number, row: Uint32Array) => row.set(pixels.subarray(y * width, (y + 1) * width));
      for (const candidate of decoded) {
        candidate.quality = compareSmartCompressionRows(width, height, rowReader(source.pixels), rowReader(candidate.pixels));
      }
      const choices = ["ORIGINAL", "HIGH", "BALANCED", "SMALL"].map((mode) => {
        const candidates = decoded.map(({ name, bytes, quality }) => ({ value: name, bytes, width, height, quality: quality! }));
        return { mode, selected: chooseSmartCompression(candidates[0]!, candidates.slice(1), mode as "ORIGINAL" | "HIGH" | "BALANCED" | "SMALL").value };
      });
      return { qualities: decoded.map(({ name, quality }) => ({ name, ...quality })), choices };
    }, { fixtures, width: golden.width, height: golden.height });

    for (const candidate of golden.candidates) {
      const measured = actual.qualities.find(({ name }) => name === candidate.name)!;
      expect(measured.exact, `${directory}/${candidate.name}`).toBe(candidate.quality.exact);
      expect(measured.alphaMatches, `${directory}/${candidate.name}`).toBe(candidate.quality.alphaMatches);
      expect(measured.darkRecall, `${directory}/${candidate.name}`).toBeCloseTo(candidate.quality.darkRecall, 4);
      if (candidate.quality.psnr === "Infinity") expect(measured.psnr, candidate.name).toBe(Number.POSITIVE_INFINITY);
      else expect(measured.psnr, `${directory}/${candidate.name}`).toBeCloseTo(candidate.quality.psnr, 1);
      expect(measured.worstTileMse, `${directory}/${candidate.name}`).toBeCloseTo(candidate.quality.worstTileMse, 1);
    }
    expect(actual.choices, directory).toEqual(golden.choices.map(({ mode, selected }) => ({ mode, selected })));
  }
});

test("Chromium Canvas JPEG candidates match Hub Android bytes and smart-mode choices", async ({ page }, testInfo) => {
  if (testInfo.project.use.browserName !== "chromium") test.skip(true, "Canvas encoder byte parity is pinned to the Chromium runtime; WebKit retains decode and selector coverage.");
  await page.goto("/");
  const archiveCases: Array<{ fixture: string; mode: string; format: string; browserBytes: number; androidBytes: number; deltaBytes: number }> = [];
  for (const group of candidateGroups) {
    const source = group.fixtures.find(({ name }) => name === "original")!;
    const secondarySourceBase64 = group.directory === "hub-smart-compression-x4-v1" || group.directory === "hub-smart-compression-x3-v1"
      ? readFileSync(new URL("../tests/fixtures/" + group.directory + "/original-secondary.png", import.meta.url)).toString("base64")
      : "";
    const result = await page.evaluate(async ({ sourceBase64, secondarySourceBase64, width, height }) => {
      const loadModule = new Function("path", "return import(path)") as (path: string) => Promise<unknown>;
      const { compareSmartCompressionRows, chooseSmartCompression } = await loadModule("/src/tools/smartCompression.ts") as typeof Compression;
      const { repackPngLosslessly } = await loadModule("/src/tools/pngLosslessRepack.ts") as typeof import("../src/tools/pngLosslessRepack");
      const { writeHubCompatibleCbz } = await loadModule("/src/tools/cbzWriter.ts") as typeof import("../src/tools/cbzWriter");
      const { writeHubCompatibleEpub } = await loadModule("/src/tools/epubWriter.ts") as typeof import("../src/tools/epubWriter");
      const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        return copy.buffer as ArrayBuffer;
      };
      const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
      const sourceBitmap = await createImageBitmap(new Blob([toArrayBuffer(sourceBytes)]));
      const sourceCanvas = new OffscreenCanvas(width, height);
      const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
      if (!sourceContext) throw new Error("Browser canvas is unavailable");
      sourceContext.drawImage(sourceBitmap, 0, 0);
      sourceBitmap.close();
      const rowPixels = (context: OffscreenCanvasRenderingContext2D): Uint32Array => {
        const rgba = context.getImageData(0, 0, width, height).data;
        const pixels = new Uint32Array(width * height);
        for (let index = 0; index < pixels.length; index += 1) {
          const offset = index * 4;
          pixels[index] = ((rgba[offset + 3]! << 24) | (rgba[offset]! << 16) | (rgba[offset + 1]! << 8) | rgba[offset + 2]!) >>> 0;
        }
        return pixels;
      };
      const sourcePixels = rowPixels(sourceContext);
      const rowReader = (pixels: Uint32Array) => (y: number, row: Uint32Array) => row.set(pixels.subarray(y * width, (y + 1) * width));
      const candidates: Array<{ value: string; bytes: Uint8Array; imageType: "PNG" | "JPEG"; width: number; height: number; quality: ReturnType<typeof compareSmartCompressionRows> }> = [];
      const generatedJpegs: Array<{ name: string; byteLength: number; base64: string }> = [];
      const candidateImages: Array<{ name: string; imageType: "PNG" | "JPEG"; byteLength: number; sha256: string; exact: boolean }> = [];
      const toBase64 = (bytes: Uint8Array) => { let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); };
      const add = async (name: string, bytes: Uint8Array) => {
        const bitmap = await createImageBitmap(new Blob([toArrayBuffer(bytes)]));
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Browser candidate canvas is unavailable");
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        const pixels = rowPixels(context);
        const quality = compareSmartCompressionRows(width, height, rowReader(sourcePixels), rowReader(pixels));
        const imageType = name.startsWith("jpeg-") ? "JPEG" : "PNG";
        candidates.push({ value: name, bytes, imageType, width, height, quality });
        const digest = await crypto.subtle.digest("SHA-256", toArrayBuffer(bytes));
        const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
        candidateImages.push({ name, imageType, byteLength: bytes.byteLength, sha256, exact: quality.exact });
        if (name.startsWith("jpeg-")) {
          generatedJpegs.push({ name, byteLength: bytes.byteLength, base64: toBase64(bytes) });
        }
      };
      await add("original", sourceBytes);
      const pngCandidate = repackPngLosslessly(sourceBytes);
      if (pngCandidate) await add("png-lossless", pngCandidate);
      for (const [name, quality] of [["jpeg-95", 0.95], ["jpeg-88", 0.88], ["jpeg-78", 0.78]] as const) {
        const blob = await sourceCanvas.convertToBlob({ type: "image/jpeg", quality });
        await add(name, new Uint8Array(await blob.arrayBuffer()));
      }
      const secondaryCandidates: typeof candidates = [];
      if (secondarySourceBase64) {
        const secondaryBytes = Uint8Array.from(atob(secondarySourceBase64), (character) => character.charCodeAt(0));
        const secondaryBitmap = await createImageBitmap(new Blob([toArrayBuffer(secondaryBytes)]));
        const secondaryCanvas = new OffscreenCanvas(width, height);
        const secondaryContext = secondaryCanvas.getContext("2d", { willReadFrequently: true });
        if (!secondaryContext) throw new Error("Second-page browser canvas is unavailable");
        secondaryContext.drawImage(secondaryBitmap, 0, 0);
        secondaryBitmap.close();
        const secondaryPixels = rowPixels(secondaryContext);
        const addSecondary = async (name: string, bytes: Uint8Array) => {
          const bitmap = await createImageBitmap(new Blob([toArrayBuffer(bytes)]));
          const canvas = new OffscreenCanvas(width, height);
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Second-page candidate canvas is unavailable");
          context.drawImage(bitmap, 0, 0);
          bitmap.close();
          const pixels = rowPixels(context);
          const quality = compareSmartCompressionRows(width, height, rowReader(secondaryPixels), rowReader(pixels));
          secondaryCandidates.push({
            value: name, bytes, imageType: name.startsWith("jpeg-") ? "JPEG" : "PNG",
            width, height, quality,
          });
        };
        await addSecondary("original", secondaryBytes);
        const secondaryPng = repackPngLosslessly(secondaryBytes);
        if (secondaryPng) await addSecondary("png-lossless", secondaryPng);
        for (const [name, quality] of [["jpeg-95", 0.95], ["jpeg-88", 0.88], ["jpeg-78", 0.78]] as const) {
          const blob = await secondaryCanvas.convertToBlob({ type: "image/jpeg", quality });
          await addSecondary(name, new Uint8Array(await blob.arrayBuffer()));
        }
      }
      const metadata = {
        title: "Synthetic compression parity", author: "", artist: "", description: "", genres: [], publisher: "", language: "en",
        series: "Synthetic compression parity", identifier: "urn:uuid:11111111-2222-3333-4444-555555555555", sourceUrl: "", status: "", rights: "", direction: "RIGHT_TO_LEFT" as const,
      };
      const archives: Array<{ mode: string; format: string; byteLength: number; base64: string; selected: string; imageType: "PNG" | "JPEG" }> = [];
      for (const mode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
        const selected = chooseSmartCompression(candidates[0]!, candidates.slice(1), mode);
        const imageType = candidateImages.find(({ name }) => name === selected.value)!.imageType;
        const page = { chapter: "Synthetic chapter", bytes: selected.bytes, width, height, imageType };
        const outputs = [
          { format: "CBZ", bytes: writeHubCompatibleCbz([page], metadata) },
          { format: "EPUB2", bytes: writeHubCompatibleEpub([page], metadata, "EPUB2") },
          { format: "EPUB", bytes: writeHubCompatibleEpub([page], metadata, "EPUB3") },
        ];
        for (const output of outputs) archives.push({ mode, format: output.format, byteLength: output.bytes.byteLength, base64: toBase64(output.bytes), selected: selected.value, imageType });
      }
      const multiArchives: Array<{ mode: string; format: string; byteLength: number; base64: string }> = [];
      if (secondaryCandidates.length) {
        for (const mode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
          const selected = chooseSmartCompression(candidates[0]!, candidates.slice(1), mode);
          const selectedSecondary = chooseSmartCompression(secondaryCandidates[0]!, secondaryCandidates.slice(1), mode);
          const imageType = candidateImages.find(({ name }) => name === selected.value)!.imageType;
          const secondaryImageType: "JPEG" | "PNG" = selectedSecondary.value.startsWith("jpeg-") ? "JPEG" : "PNG";
          const pages = [
            { bytes: selected.bytes, width, height, imageType, chapter: "Synthetic chapter 1" },
            { bytes: selectedSecondary.bytes, width, height, imageType: secondaryImageType, chapter: "Synthetic chapter 2" },
          ];
          const outputs = [
            { format: "CBZ", bytes: writeHubCompatibleCbz(pages, metadata) },
            { format: "EPUB2", bytes: writeHubCompatibleEpub(pages, metadata, "EPUB2") },
            { format: "EPUB", bytes: writeHubCompatibleEpub(pages, metadata, "EPUB3") },
          ];
          for (const output of outputs) multiArchives.push({ mode, format: output.format, byteLength: output.bytes.byteLength, base64: toBase64(output.bytes) });
        }
      }
      return {
        generatedJpegs,
        candidateImages,
        archives,
        multiArchives,
        choices: (["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const).map((mode) => ({ mode, selected: chooseSmartCompression(candidates[0]!, candidates.slice(1), mode).value })),
      };
    }, { sourceBase64: source.bytes, secondarySourceBase64, width: group.golden.width, height: group.golden.height });

    for (const jpeg of result.generatedJpegs) {
      const expected = group.golden.candidates.find(({ name }) => name === jpeg.name)!;
      const bytes = Buffer.from(jpeg.base64, "base64");
      expect(jpeg.byteLength, `${group.directory}/${jpeg.name} size`).toBe(expected.byteLength);
      expect(createHash("sha256").update(bytes).digest("hex"), `${group.directory}/${jpeg.name} SHA-256`).toBe(expected.sha256);
    }
    for (const expected of group.golden.candidates.filter(({ name }) => name === "png-lossless")) {
      const actual = result.candidateImages.find(({ name }) => name === expected.name)!;
      expect(actual.byteLength, `${group.directory}/${expected.name} size`).toBe(expected.byteLength);
      expect(actual.sha256, `${group.directory}/${expected.name} SHA-256`).toBe(expected.sha256);
    }
    expect(result.choices, group.directory).toEqual(group.golden.choices.map(({ mode, selected }) => ({ mode, selected })));
    for (const archive of result.archives) {
      const android = group.golden.archiveSizes.find(({ mode, format }) => mode === archive.mode && format === archive.format)!;
      expect(archive.selected, `${group.directory}/${archive.mode}/${archive.format} candidate`).toBe(group.golden.choices.find(({ mode }) => mode === archive.mode)!.selected);
      expect(archive.imageType, `${group.directory}/${archive.mode}/${archive.format} image type`).toBe(android.imageType);
      const zipBytes = Buffer.from(archive.base64, "base64");
      expect(zipBytes.byteLength, `${group.directory}/${archive.mode}/${archive.format} archive length`).toBe(archive.byteLength);
      const entries = Object.entries(unzipSync(new Uint8Array(zipBytes))).map(([name, bytes]) => ({ name, byteLength: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex") }));
      expect(entries.map(({ name }) => name), `${group.directory}/${archive.mode}/${archive.format} member order`).toEqual(android.entries.map(({ name }) => name));
      const imageEntry = entries.find(({ name }) => name.endsWith("p00001.png") || name.endsWith("p00001.jpg"))!;
      const androidImageEntry = android.entries.find(({ name }) => name === imageEntry.name)!;
      const selectedCandidate = result.candidateImages.find(({ name }) => name === archive.selected)!;
      expect(selectedCandidate.imageType).toBe(android.imageType);
      if (selectedCandidate.imageType === "PNG") expect(selectedCandidate.exact, `${group.directory}/${archive.mode} lossless PNG pixels`).toBe(true);
      expect(imageEntry.byteLength).toBe(selectedCandidate.byteLength);
      expect(imageEntry.sha256).toBe(selectedCandidate.sha256);
      if (selectedCandidate.imageType === "JPEG") expect(selectedCandidate.sha256).toBe(android.imageSha256);
      expect(androidImageEntry.sha256).toBe(android.imageSha256);
      for (const entry of entries.filter(({ name }) => name !== imageEntry.name)) {
        const expected = android.entries.find(({ name }) => name === entry.name)!;
        expect(entry.byteLength, `${group.directory}/${archive.mode}/${archive.format}/${entry.name} member size`).toBe(expected.byteLength);
        expect(entry.sha256, `${group.directory}/${archive.mode}/${archive.format}/${entry.name} member SHA-256`).toBe(expected.sha256);
      }
      archiveCases.push({ fixture: group.directory, mode: archive.mode, format: archive.format, browserBytes: archive.byteLength, androidBytes: android.totalBytes, deltaBytes: archive.byteLength - android.totalBytes });
    }
    if (result.multiArchives.length) {
      const multiGolden = JSON.parse(readFileSync(
        new URL("../tests/fixtures/" + group.directory + "/hub-android-multipage-archives-v1.json", import.meta.url),
        "utf8",
      )) as {
        hubCommit: string;
        width: number;
        height: number;
        cases: Array<{
          mode: string;
          format: string;
          totalBytes: number;
          entries: Array<{ name: string; byteLength: number; sha256: string }>;
        }>;
      };
      expect(multiGolden.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
      expect(multiGolden.width).toBe(group.golden.width);
      expect(multiGolden.height).toBe(group.golden.height);
      for (const archive of result.multiArchives) {
        const expected = multiGolden.cases.find(({ mode, format }) => mode === archive.mode && format === archive.format)!;
        const zipBytes = Buffer.from(archive.base64, "base64");
        expect(zipBytes.byteLength, group.directory + "/" + archive.mode + "/" + archive.format).toBe(expected.totalBytes);
        const entries = Object.entries(unzipSync(new Uint8Array(zipBytes))).map(([name, bytes]) => ({
          name, byteLength: bytes.byteLength, sha256: createHash("sha256").update(bytes).digest("hex"),
        }));
        expect(entries, group.directory + "/" + archive.mode + "/" + archive.format + " Android members").toEqual(expected.entries);
      }
    }
  }
  if (updateBrowserArchiveGolden) {
    writeFileSync(browserArchiveGoldenPath, JSON.stringify({ hubCommit: "b5edb30235bdf7bb431b03434e708ee856158dbb", cases: archiveCases }, null, 2) + "\n");
  } else {
    expect(browserArchiveGolden!.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
    expect(archiveCases).toEqual(browserArchiveGolden!.cases);
  }
});

test("X4 worker CBZ page pixels match the Android quantized raster golden", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  const androidLevels = readFileSync(new URL("../tests/fixtures/hub-android-page-levels-xtch-x4-v1.bin", import.meta.url));
  const androidSourceHash = readFileSync(new URL("../tests/fixtures/hub-android-decoded-source-rgba.sha256", import.meta.url), "utf8").trim();
  const sourceDecode = await page.evaluate(async (sourceBase64) => {
    const bytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Decoded-source parity canvas is unavailable.");
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const rgba = new Uint8Array(pixels.byteLength);
      rgba.set(pixels);
      const hashBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", rgba.buffer as ArrayBuffer));
      const sha256 = Array.from(hashBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      return { width: bitmap.width, height: bitmap.height, sha256 };
    } finally { bitmap.close(); }
  }, source.toString("base64"));
  expect(sourceDecode).toEqual({ width: 613, height: 1017, sha256: androidSourceHash });

  const result = await page.evaluate(async ({ sourceBase64 }) => {
    const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
    const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
    const response = await new Promise<{ type: string; bytes?: ArrayBuffer; name?: string; details?: { format: string; pageCount: number; width: number; height: number }; message?: string }>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        if (event.data.type === "progress") return;
        resolve(event.data);
        worker.terminate();
      };
      worker.onerror = (event) => { worker.terminate(); reject(new Error(event.message)); };
      worker.postMessage({
        id: "x4-smart-archive-parity", action: "convert", file: new File([sourceBytes], "synthetic-x4.png", { type: "image/png" }),
        device: "x4", format: "CBZ", title: "Synthetic compression parity", dither: true, renderAlgorithm: "LEGACY",
      });
    });
    if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "Worker did not return a CBZ.");
    let binary = "";
    for (const byte of new Uint8Array(response.bytes)) binary += String.fromCharCode(byte);
    return { archiveBase64: btoa(binary), name: response.name, details: response.details };
  }, { sourceBase64: source.toString("base64") });

  expect(result.name).toBe("Synthetic compression parity.cbz");
  expect(result.details).toMatchObject({ format: "CBZ", pageCount: 1, width: 480, height: 800 });
  const archive = Buffer.from(result.archiveBase64, "base64");
  const entries = unzipSync(new Uint8Array(archive));
  expect(Object.keys(entries)).toEqual(["pages/p00001.png", "ComicInfo.xml", "nooir-metadata.json"]);
  const browserPage = Buffer.from(entries["pages/p00001.png"]!);
  const comparison = await page.evaluate(async ({ androidLevelsBase64, browserBase64 }) => {
    const bitmap = await createImageBitmap(new Blob([
      Uint8Array.from(atob(browserBase64), (character) => character.charCodeAt(0)),
    ], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Canvas is unavailable");
      context.drawImage(bitmap, 0, 0);
      const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const expected = Uint8Array.from(atob(androidLevelsBase64), (character) => character.charCodeAt(0));
      let differingPixels = 0;
      for (let i = 0; i < expected.length; i++) {
        const levelGray = Math.round(expected[i]! * 255 / 3), offset = i * 4;
        if (rgba[offset] !== levelGray || rgba[offset + 1] !== levelGray || rgba[offset + 2] !== levelGray || rgba[offset + 3] !== 255) differingPixels++;
      }
      return { width: canvas.width, height: canvas.height, pixels: expected.length, differingPixels };
    } finally { bitmap.close(); }
  }, { androidLevelsBase64: androidLevels.toString("base64"), browserBase64: browserPage.toString("base64") });
  expect(comparison).toEqual({ width: 480, height: 800, pixels: 480 * 800, differingPixels: 0 });
  expect(createHash("sha256").update(browserPage).digest("hex")).toMatch(/^[a-f0-9]{64}$/);
});

test("conversion pipeline source pixels match Android BitmapFactory for conversion fixtures", async ({ page }) => {
  await page.goto("/");
  const reference = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-android-source-decode-goldens-v1.json", import.meta.url), "utf8")) as {
    androidRuntime: string;
    sources: Array<{ name: string; width: number; height: number; rgbaSha256: string }>;
  };
  const observed = await page.evaluate(async (sources) => {
    const decode = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const results: Array<{ name: string; width: number; height: number; rgbaSha256: string }> = [];
    const decoderPath = "/src/tools/androidPngDecode.ts";
    const { decodeAndroidCompatiblePng } = await import(/* @vite-ignore */ decoderPath);
    for (const source of sources) {
      const bytes = decode(source.base64);
      const androidDecoded = decodeAndroidCompatiblePng(bytes);
      if (androidDecoded) {
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", androidDecoded.rgba.buffer));
        results.push({ name: source.name, width: androidDecoded.width, height: androidDecoded.height,
          rgbaSha256: Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("") });
      } else {
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        try {
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Decoded-source parity canvas is unavailable.");
          context.drawImage(bitmap, 0, 0);
          const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
          const owned = new Uint8Array(pixels.byteLength); owned.set(pixels);
          const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", owned.buffer as ArrayBuffer));
          const rgbaSha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
          results.push({ name: source.name, width: bitmap.width, height: bitmap.height, rgbaSha256 });
        } finally { bitmap.close(); }
      }
    }
    return results;
  }, reference.sources.map(({ name }) => ({ name, base64: readFileSync(new URL(`../tests/fixtures/${name}`, import.meta.url)).toString("base64") })));
  expect(observed, `Browser decoded RGBA compared with ${reference.androidRuntime}`).toEqual(reference.sources);
});

test("worker compression modes preserve Android X3/X4 pages in CBZ and EPUB", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  const sizeCases: Array<Record<string, string | number | null>> = [];
  for (const profile of [
    { device: "x4", width: 480, height: 800, levelsFile: "hub-android-page-levels-xtch-x4-v1.bin" },
    { device: "x3", width: 528, height: 792, levelsFile: "hub-android-page-levels-xtch-x3-v1.bin" },
  ]) {
  const androidLevels = readFileSync(new URL("../tests/fixtures/" + profile.levelsFile, import.meta.url));
  const golden = JSON.parse(readFileSync(
    new URL("../tests/fixtures/hub-render-" + profile.device + "-smart-compression-v1.json", import.meta.url),
    "utf8",
  )) as {
    hubCommit: string;
    device: string;
    width: number;
    height: number;
    cases: Array<{
      mode: string;
      format: string;
      imageType: "PNG" | "JPEG";
      imageSha256: string;
      totalBytes: number | null;
      entries: Array<{ name: string; byteLength: number; sha256: string }>;
    }>;
  };
  expect(golden.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
  expect(golden.device).toBe(profile.device);
  expect(golden.width).toBe(profile.width);
  expect(golden.height).toBe(profile.height);
  let originalBrowserPngBytes = 0;
  for (const mode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
    const formats = ["CBZ", "EPUB2", "EPUB3"] as const;
    for (const format of formats) {
    const result = await page.evaluate(async ({ sourceBase64, compressionMode, device, format }) => {
      const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
      const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
      try {
        const response = await new Promise<{ type: string; bytes?: ArrayBuffer; details?: { format: string; pageCount: number; width: number; height: number }; message?: string }>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error("Smart-compression worker timed out.")), 30_000);
          worker.onmessage = (event: MessageEvent) => {
            if (event.data.type === "progress") return;
            window.clearTimeout(timeout);
            resolve(event.data);
          };
          worker.onerror = (event) => {
            window.clearTimeout(timeout);
            reject(new Error(event.message));
          };
          worker.postMessage({
            id: "android-worker-compression-" + compressionMode, action: "convert",
            file: new File([sourceBytes], "hub-render-source-v1.png", { type: "image/png" }),
            device, format, title: "Synthetic compression parity",
            dither: true, renderAlgorithm: "LEGACY", compressionMode,
          });
        });
        if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "Worker did not return a CBZ.");
        let binary = "";
        for (const byte of new Uint8Array(response.bytes)) binary += String.fromCharCode(byte);
        return { archiveBase64: btoa(binary), details: response.details };
      } finally { worker.terminate(); }
    }, { sourceBase64: source.toString("base64"), compressionMode: mode, device: profile.device, format });

    expect(result.details).toMatchObject({ format, pageCount: 1, width: golden.width, height: golden.height });
    const archiveBytes = Buffer.from(result.archiveBase64, "base64");
    const expected = golden.cases.find(({ mode: expectedMode, format: expectedFormat }) => expectedMode === mode && expectedFormat === format)!;
    const entries = Object.entries(unzipSync(new Uint8Array(archiveBytes))).map(([name, bytes]) => {
      const digestBytes = name === "OEBPS/package.opf"
        ? Buffer.from(new TextDecoder().decode(bytes).replace(/urn:uuid:[0-9a-f-]{36}/gi, "urn:uuid:00000000-0000-0000-0000-000000000000"))
        : bytes;
      return { name, byteLength: bytes.byteLength, sha256: createHash("sha256").update(digestBytes).digest("hex") };
    });
    expect(entries.map(({ name }) => name)).toEqual(expected.entries.map(({ name }) => name));
    expect(entries.filter(({ name }) => !name.startsWith("pages/") && !name.includes("/images/"))).toEqual(
      expected.entries.filter(({ name }) => !name.startsWith("pages/") && !name.includes("/images/")),
    );
    const imageEntry = entries.find(({ name }) => name.endsWith("p00001.png") || name.endsWith("p00001.jpg"))!;
    expect(imageEntry.name.endsWith(expected.imageType === "JPEG" ? ".jpg" : ".png")).toBe(true);
    const androidImage = expected.entries.find(({ name }) => /p00001\.(?:png|jpg)$/i.test(name))!;
    sizeCases.push({
      device: profile.device,
      mode,
      format,
      androidImageBytes: androidImage.byteLength,
      browserImageBytes: imageEntry.byteLength,
      imageDeltaBytes: imageEntry.byteLength - androidImage.byteLength,
      androidImageSha256: expected.imageSha256,
      browserImageSha256: imageEntry.sha256,
      androidArchiveBytes: expected.totalBytes,
      browserArchiveBytes: expected.totalBytes === null ? null : archiveBytes.byteLength,
      archiveDeltaBytes: expected.totalBytes === null ? null : archiveBytes.byteLength - expected.totalBytes,
    });
    const imageBytes = unzipSync(new Uint8Array(archiveBytes))[imageEntry.name]!;
    const pixelComparison = await compareAndroidPagePixels(page, imageBytes, androidLevels, expected.imageType);
    expect(pixelComparison).toEqual({ width: golden.width, height: golden.height, differingPixels: 0 });
    if (mode === "ORIGINAL") {
      originalBrowserPngBytes = imageEntry.byteLength;
      continue;
    }
    expect(imageEntry.byteLength, mode + " reduces the browser-generated page image").toBeLessThan(originalBrowserPngBytes);
    }
  }
  }
  const sizeReport = {
    hubCommit: "b5edb30235bdf7bb431b03434e708ee856158dbb",
    androidApi: 35,
    browserName: page.context().browser()?.browserType().name() ?? "unknown",
    chromiumVersion: page.context().browser()?.version() ?? "unknown",
    cases: sizeCases,
  };
  const sizeGoldenPath = new URL("../tests/fixtures/hub-smart-compression-worker-sizes-v1.json", import.meta.url);
  if (updateWorkerSizeGolden) {
    expect(sizeReport.browserName).toBe("chromium");
    writeFileSync(sizeGoldenPath, JSON.stringify(sizeReport, null, 2) + "\n");
  } else if (sizeReport.browserName === "chromium") {
    expect(JSON.parse(readFileSync(sizeGoldenPath, "utf8"))).toEqual(sizeReport);
  }
});

test("multi-page worker compression keeps Android page order in all archive writers", async ({ page }) => {
  await page.goto("/");
  const firstPage = readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  const secondPage = readFileSync(new URL("../tests/fixtures/hub-render-source-inverted-v1.png", import.meta.url));
  const sourceArchive = zipSync({ "001-original.png": firstPage, "002-inverted.png": secondPage }, { level: 0 });
  for (const profile of [
    { device: "x4", width: 480, height: 800, levelsFiles: ["hub-android-page-levels-xtch-x4-v1.bin", "hub-android-page-levels-xtch-x4-inverted-v1.bin"] },
    { device: "x3", width: 528, height: 792, levelsFiles: ["hub-android-page-levels-xtch-x3-v1.bin", "hub-android-page-levels-xtch-x3-inverted-v1.bin"] },
  ]) {
    const androidPages = profile.levelsFiles.map((file) => readFileSync(new URL("../tests/fixtures/" + file, import.meta.url)));
    for (const mode of ["ORIGINAL", "HIGH"] as const) {
      const formats = ["CBZ", "EPUB2", "EPUB3"] as const;
      for (const format of formats) {
        const result = await page.evaluate(async ({ archiveBase64, compressionMode, device, format }) => {
          const archive = Uint8Array.from(atob(archiveBase64), (character) => character.charCodeAt(0));
          const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
          try {
            const response = await new Promise<{ type: string; bytes?: ArrayBuffer; details?: { format: string; pageCount: number; width: number; height: number }; message?: string }>((resolve, reject) => {
              const timeout = window.setTimeout(() => reject(new Error("Multi-page worker timed out.")), 30_000);
              worker.onmessage = (event: MessageEvent) => {
                if (event.data.type === "progress") return;
                window.clearTimeout(timeout);
                resolve(event.data);
              };
              worker.onerror = (event) => {
                window.clearTimeout(timeout);
                reject(new Error(event.message));
              };
              worker.postMessage({
                id: "android-multipage-" + device + "-" + compressionMode + "-" + format,
                action: "convert",
                file: new File([archive], "synthetic-pages.cbz", { type: "application/vnd.comicbook+zip" }),
                device, format, title: "Synthetic multipage parity",
                dither: true, renderAlgorithm: "LEGACY", compressionMode,
              });
            });
            if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "Worker did not return a converted archive.");
            return {
              archiveBase64: btoa(Array.from(new Uint8Array(response.bytes), (byte) => String.fromCharCode(byte)).join("")),
              details: response.details,
            };
          } finally { worker.terminate(); }
        }, { archiveBase64: Buffer.from(sourceArchive).toString("base64"), compressionMode: mode, device: profile.device, format });

        expect(result.details).toMatchObject({ format, pageCount: 2, width: profile.width, height: profile.height });
        const output = unzipSync(Buffer.from(result.archiveBase64, "base64"));
        const outputPages = Object.entries(output)
          .filter(([name]) => /p\d{5}\.(?:png|jpg)$/i.test(name))
          .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
        expect(outputPages).toHaveLength(2);
        expect(outputPages.map(([name]) => name.match(/p(\d{5})\./)?.[1])).toEqual(["00001", "00002"]);
        for (let index = 0; index < outputPages.length; index++) {
          const [name, bytes] = outputPages[index]!;
          const imageType = name.endsWith(".jpg") ? "JPEG" : "PNG";
          const comparison = await compareAndroidPagePixels(page, bytes, androidPages[index]!, imageType);
          expect(comparison).toEqual({ width: profile.width, height: profile.height, differingPixels: 0 });
        }
      }
    }
  }
});

test("default worker archive writers preserve Android alpha compositing", async ({ page }) => {
  const compressionModuleRequests: string[] = [];
  page.on("request", (request) => {
    if (/smartCompression|pngLosslessRepack/i.test(request.url())) compressionModuleRequests.push(request.url());
  });
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-alpha-source-v1.png", import.meta.url));
  const androidLevels = readFileSync(new URL("../tests/fixtures/hub-android-alpha-page-levels-xtch-x4-v1.bin", import.meta.url));
  for (const format of ["CBZ", "EPUB2", "EPUB3"] as const) {
    const result = await page.evaluate(async ({ sourceBase64, format }) => {
      const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
      const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
      try {
        const response = await new Promise<{ type: string; bytes?: ArrayBuffer; details?: { format: string; pageCount: number; width: number; height: number }; message?: string }>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error("Alpha-source worker timed out.")), 30_000);
          worker.onmessage = (event: MessageEvent) => {
            if (event.data.type === "progress") return;
            window.clearTimeout(timeout);
            resolve(event.data);
          };
          worker.onerror = (event) => {
            window.clearTimeout(timeout);
            reject(new Error(event.message));
          };
          worker.postMessage({
            id: "android-alpha-worker-" + format,
            action: "convert",
            file: new File([sourceBytes], "hub-alpha-source-v1.png", { type: "image/png" }),
            device: "x4", format, title: "Synthetic alpha parity",
            dither: true, renderAlgorithm: "LEGACY",
          });
        });
        if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "Worker did not return an archive.");
        return {
          archiveBase64: btoa(Array.from(new Uint8Array(response.bytes), (byte) => String.fromCharCode(byte)).join("")),
          details: response.details,
        };
      } finally { worker.terminate(); }
    }, { sourceBase64: source.toString("base64"), format });

    expect(result.details).toMatchObject({ format, pageCount: 1, width: 480, height: 800 });
    const archive = unzipSync(Buffer.from(result.archiveBase64, "base64"));
    const image = Object.entries(archive).find(([name]) => /p00001\.png$/i.test(name));
    expect(image).toBeDefined();
    const comparison = await compareAndroidPagePixels(page, image![1], androidLevels, "PNG");
    expect(comparison).toEqual({ width: 480, height: 800, differingPixels: 0 });
  }
  expect(compressionModuleRequests).toEqual([]);
});

test("alpha-derived worker pages stay within Hub compression quality gates", async ({ page }, testInfo) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-alpha-source-v1.png", import.meta.url));
  const androidLevels = readFileSync(new URL("../tests/fixtures/hub-android-alpha-page-levels-xtch-x4-v1.bin", import.meta.url));
  const androidDecodeSha256 = "59de8f05eb3f539cc9c4436a2b2b0643371c3e6111f25768a85e058c33bd0b75";
  const decodeVariants = await page.evaluate(async (sourceBase64) => {
    const bytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
    const variants = [
      { id: "default", options: {} },
      { id: "premultiply-none", options: { premultiplyAlpha: "none" as const } },
      { id: "premultiply-premultiply", options: { premultiplyAlpha: "premultiply" as const } },
      { id: "none-no-color-conversion", options: { premultiplyAlpha: "none" as const, colorSpaceConversion: "none" as const } },
      { id: "premultiply-no-color-conversion", options: { premultiplyAlpha: "premultiply" as const, colorSpaceConversion: "none" as const } },
    ];
    const result: Record<string, string> = {};
    for (const variant of variants) {
      let bitmap: ImageBitmap | undefined;
      try {
        bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }), variant.options);
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Alpha decode reference canvas unavailable.");
        context.drawImage(bitmap, 0, 0);
        const rgba = new Uint8Array(context.getImageData(0, 0, bitmap.width, bitmap.height).data);
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", rgba.buffer));
        result[variant.id] = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
      } catch (error) {
        result[variant.id] = `unsupported: ${error instanceof Error ? error.message : String(error)}`;
      } finally { bitmap?.close(); }
    }
    const decoderPath = "/src/tools/androidPngDecode.ts";
    const { decodeAndroidCompatiblePng } = await import(/* @vite-ignore */ decoderPath);
    const androidCompatible = decodeAndroidCompatiblePng(bytes);
    if (!androidCompatible) throw new Error("Deterministic Android PNG decoder did not accept the alpha fixture.");
    const androidCompatibleDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", androidCompatible.rgba.buffer));
    return { browserOptions: result,
      androidCompatible: Array.from(androidCompatibleDigest, (byte) => byte.toString(16).padStart(2, "0")).join("") };
  }, source.toString("base64"));
  await testInfo.attach("android-api35-alpha-decode-variants.json", {
    body: Buffer.from(JSON.stringify({ androidDecodeSha256, webkitDecodeSha256: decodeVariants }, null, 2)),
    contentType: "application/json",
  });
  expect(decodeVariants.androidCompatible, `Android-compatible PNG decode ${JSON.stringify(decodeVariants)}`)
    .toBe(androidDecodeSha256);
  for (const mode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
    const result = await page.evaluate(async ({ sourceBase64, compressionMode }) => {
      const sourceBytes = Uint8Array.from(atob(sourceBase64), (character) => character.charCodeAt(0));
      const worker = new Worker("/src/tools/conversionWorker.ts", { type: "module" });
      try {
        const response = await new Promise<{ type: string; bytes?: ArrayBuffer; details?: { format: string; pageCount: number; width: number; height: number }; message?: string }>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error("Alpha-compression worker timed out.")), 30_000);
          worker.onmessage = (event: MessageEvent) => {
            if (event.data.type === "progress") return;
            window.clearTimeout(timeout);
            resolve(event.data);
          };
          worker.onerror = (event) => {
            window.clearTimeout(timeout);
            reject(new Error(event.message));
          };
          worker.postMessage({
            id: "android-alpha-compression-" + compressionMode,
            action: "convert",
            file: new File([sourceBytes], "hub-alpha-source-v1.png", { type: "image/png" }),
            device: "x4", format: "CBZ", title: "Synthetic alpha parity",
            dither: true, renderAlgorithm: "LEGACY", compressionMode,
          });
        });
        if (response.type !== "result" || !response.bytes) throw new Error(response.message ?? "Worker did not return a CBZ.");
        return {
          archiveBase64: btoa(Array.from(new Uint8Array(response.bytes), (byte) => String.fromCharCode(byte)).join("")),
          details: response.details,
        };
      } finally { worker.terminate(); }
    }, { sourceBase64: source.toString("base64"), compressionMode: mode });

    expect(result.details).toMatchObject({ format: "CBZ", pageCount: 1, width: 480, height: 800 });
    const archive = unzipSync(Buffer.from(result.archiveBase64, "base64"));
    const image = Object.entries(archive).find(([name]) => /p00001\.(png|jpg)$/i.test(name));
    expect(image).toBeDefined();
    const imageType = image![0].endsWith(".jpg") ? "JPEG" : "PNG";
    const quality = await measureAndroidCompressionQuality(page, image![1], androidLevels, imageType, mode);
    expect(quality.width).toBe(480);
    expect(quality.height).toBe(800);
    expect(quality.quality.alphaMatches).toBe(true);
    expect(quality.accepted, `Android compression gate (${mode}, ${imageType}): ${JSON.stringify(quality)}`).toBe(true);
    if (mode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
  }
});

test("line-art worker modes preserve Android profiles and Hub quality gates", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url));
  for (const profile of [
    { device: "x4", width: 480, height: 800, levelsFile: "hub-android-page-levels-line-art-x4-v1.bin" },
    { device: "x3", width: 528, height: 792, levelsFile: "hub-android-page-levels-line-art-x3-v1.bin" },
  ]) {
    const androidLevels = readFileSync(new URL("../tests/fixtures/" + profile.levelsFile, import.meta.url));
    for (const mode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
      const formats = mode === "HIGH" ? ["CBZ", "EPUB2", "EPUB3"] as const : ["CBZ"] as const;
      for (const format of formats) {
        const result = await runWorkerCompressionPage(page, {
          source, device: profile.device, format, title: "Synthetic line-art parity",
          dither: true, renderAlgorithm: "LEGACY", compressionMode: mode,
        });
        expect(result.details).toMatchObject({ format, pageCount: 1, width: profile.width, height: profile.height });
        const quality = await measureAndroidCompressionQuality(page, result.page, androidLevels, result.imageType, mode);
        expect(quality.width).toBe(profile.width);
        expect(quality.height).toBe(profile.height);
        expect(quality.quality.alphaMatches).toBe(true);
        expect(quality.accepted, `Android compression gate (${profile.device}, ${format}, ${mode}): ${JSON.stringify(quality)}`).toBe(true);
        if (mode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
      }
    }
  }
});

test("smart-compression modes retain quality on the Android oversized-row writer fixture", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-android-oversized-row-v1.png", import.meta.url));
  const androidBook = readFileSync(new URL(
    "../tests/fixtures/hub-android-oversized-row-x4-xtch-landscape-enlarge-book-v1.bin", import.meta.url,
  ));
  const androidPages = decodeAndroidXtchBook(androidBook);
  expect(androidPages).toHaveLength(3);
  const manga: Partial<HubMangaOptions> = {
    layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
    orientation: "LANDSCAPE", overlapPercent: 0, panelMode: "ROW_BY_ROW",
    showFullPageBeforeSplits: false, contextPeekPercent: 0,
    enlargeOversizedSplits: true, minimumScreenFillPercent: 50,
    keepChapterFirstPageWhole: false,
  };
  for (const mode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
    const formats = mode === "HIGH" ? ["CBZ", "EPUB2", "EPUB3"] as const : ["CBZ"] as const;
    for (const format of formats) {
      const result = await runWorkerCompressionPage(page, {
        source, device: "x4", format, title: "Synthetic oversized-row compression",
        dither: true, renderAlgorithm: "LEGACY", compressionMode: mode, manga,
      });
      expect(result.details).toMatchObject({ format, pageCount: 3, width: 480, height: 800 });
      expect(result.pages).toHaveLength(androidPages.length);
      for (const [index, candidate] of result.pages.entries()) {
        const quality = await measureAndroidCompressionQuality(page, candidate.page, androidPages[index]!, candidate.imageType, mode);
        expect(quality).toMatchObject({ width: 480, height: 800, accepted: true, quality: { alphaMatches: true } });
        if (mode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
      }
    }
  }
});

test("line-art worker modes preserve all explicit Hub rendering styles", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url));
  const profiles = [
    { device: "x4", width: 480, height: 800 },
    { device: "x3", width: 528, height: 792 },
  ];
  const renderings = [
    { algorithm: "FLOYD_STEINBERG", dither: true },
    { algorithm: "ATKINSON", dither: true },
    { algorithm: "BAYER_8X8", dither: true },
    { algorithm: "THRESHOLD", dither: false },
  ] as const;

  for (const profile of profiles) {
    for (const rendering of renderings) {
      const androidLevels = readFileSync(new URL(
        `../tests/fixtures/hub-android-page-levels-line-art-${profile.device}-${rendering.algorithm.toLowerCase()}-v1.bin`,
        import.meta.url,
      ));
      for (const compressionMode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
        const result = await runWorkerCompressionPage(page, {
          source, device: profile.device, format: "CBZ", title: "Synthetic line-art render parity",
          dither: rendering.dither, renderAlgorithm: rendering.algorithm, compressionMode,
        });
        expect(result.details).toMatchObject({ format: "CBZ", pageCount: 1, width: profile.width, height: profile.height });
        const quality = await measureAndroidCompressionQuality(page, result.page, androidLevels, result.imageType, compressionMode);
        expect(quality.width).toBe(profile.width);
        expect(quality.height).toBe(profile.height);
        expect(quality.quality.alphaMatches).toBe(true);
        expect(quality.accepted, `Android compression gate (${profile.device}, ${rendering.algorithm}, ${compressionMode}): ${JSON.stringify(quality)}`).toBe(true);
        if (compressionMode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
      }
    }
  }
});

test("Hub render styles retain Android pages across X4 Pro, X4 Classic and Picco output formats", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url));
  const profiles = [
    { profile: deviceProfiles.find(({ id }) => id === "x4pro")!, formats: ["CBZ", "EPUB2", "EPUB3"] as const, levelsDevice: "x4" },
    { profile: deviceProfiles.find(({ id }) => id === "x4classic")!, formats: ["EPUB2", "EPUB3"] as const, levelsDevice: "x4" },
    { profile: deviceProfiles.find(({ id }) => id === "picco")!, formats: ["EPUB2", "EPUB3"] as const, levelsDevice: "x4" },
  ] as const;
  const renderings = [
    { algorithm: "FLOYD_STEINBERG", dither: true },
    { algorithm: "ATKINSON", dither: true },
    { algorithm: "BAYER_8X8", dither: true },
    { algorithm: "THRESHOLD", dither: false },
  ] as const;

  for (const profile of profiles) {
    for (const rendering of renderings) {
      const androidLevels = readFileSync(new URL(
        `../tests/fixtures/hub-android-page-levels-line-art-${profile.levelsDevice}-${rendering.algorithm.toLowerCase()}-v1.bin`,
        import.meta.url,
      ));
      for (const compressionMode of ["ORIGINAL", "HIGH"] as const) {
        for (const format of profile.formats) {
          const result = await runWorkerCompressionPage(page, {
            source, device: profile.profile.id, format, title: "Synthetic profile render parity",
            dither: rendering.dither, renderAlgorithm: rendering.algorithm, compressionMode,
          });
          expect(result.details).toMatchObject({ format, pageCount: 1, width: profile.profile.width, height: profile.profile.height });
          const quality = await measureAndroidCompressionQuality(page, result.page, androidLevels, result.imageType, compressionMode);
          expect(quality.width).toBe(profile.profile.width);
          expect(quality.height).toBe(profile.profile.height);
          expect(quality.quality.alphaMatches).toBe(true);
          expect(quality.accepted, `Android compression gate (${profile.profile.id}, ${rendering.algorithm}, ${compressionMode}): ${JSON.stringify(quality)}`).toBe(true);
          if (compressionMode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
        }
      }
    }
  }
});

test("X4 Pro XTC and XTCH exports preserve Android page bytes for verified baseline styles", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url));
  const profile = deviceProfiles.find(({ id }) => id === "x4pro")!;
  expect(profile.formats.join(" ")).toContain("XTC / XTCH");
  const title = "Synthetic X4 Pro monochrome parity";
  const renderings = [
    { algorithm: "LEGACY", dither: true },
    { algorithm: "FLOYD_STEINBERG", dither: true },
    { algorithm: "ATKINSON", dither: true },
    { algorithm: "BAYER_8X8", dither: true },
    { algorithm: "THRESHOLD", dither: false },
  ] as const;
  const mismatches: string[] = [];
  for (const rendering of renderings.filter(({ algorithm }) => algorithm === "LEGACY" || algorithm === "FLOYD_STEINBERG")) {
    for (const format of ["XTC", "XTCH"] as const) {
      const result = await runWorkerXtcPage(page, { source, format, title, renderAlgorithm: rendering.algorithm, dither: rendering.dither });
      expect(result.inspection).toMatchObject({ format, pageCount: 1, title, width: profile.width, height: profile.height });
      const pixels = result.inspection.thumbnails[0]!;
      expect(pixels).toMatchObject({ width: profile.width, height: profile.height });
      const view = new DataView(result.bytes.buffer, result.bytes.byteOffset, result.bytes.byteLength);
      const pageTable = Number(view.getBigUint64(24, true));
      const pageOffset = Number(view.getBigUint64(pageTable, true));
      const pageLength = view.getUint32(pageTable + 8, true);
      const actualPageBytes = result.bytes.subarray(pageOffset, pageOffset + pageLength);
      const expectedPageBytes = readFileSync(new URL(
        `../tests/fixtures/hub-android-xtc-page-line-art-x4-${format.toLowerCase()}-${rendering.algorithm.toLowerCase()}-v1.bin`,
        import.meta.url,
      ));
      if (!actualPageBytes.equals(expectedPageBytes)) mismatches.push(`${format} ${rendering.algorithm}`);
    }
  }
  expect(mismatches, "Android page-byte parity differences in verified baseline styles").toEqual([]);
});

test.skip("X4 Pro XTC/XTCH alternate rendering exports await Android raster investigation", async () => {});

test("X4 Pro line-art source sampling matches the pre-quantization Android Canvas frame", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url)).toString("base64");
  const androidFrame = readFileSync(new URL("../tests/fixtures/hub-android-rendered-line-art-x4-v1.png", import.meta.url)).toString("base64");
  const result = await page.evaluate(async ({ sourceBase64, androidBase64 }) => {
    const decode = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const sourceBitmap = await createImageBitmap(new Blob([decode(sourceBase64)], { type: "image/png" }));
    const androidBitmap = await createImageBitmap(new Blob([decode(androidBase64)], { type: "image/png" }));
    try {
      const sourceCanvas = new OffscreenCanvas(sourceBitmap.width, sourceBitmap.height);
      const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
      if (!sourceContext) throw new Error("Parity source canvas unavailable.");
      sourceContext.drawImage(sourceBitmap, 0, 0);
      const sourcePixels = sourceContext.getImageData(0, 0, sourceBitmap.width, sourceBitmap.height).data;
      const samplerModulePath: string = "/src/tools/androidCanvasRaster.ts";
      const { renderAndroidCanvasSubset } = await import(samplerModulePath);
      const browser = renderAndroidCanvasSubset(sourcePixels, sourceBitmap.width, sourceBitmap.height, 480, 800,
        { left: 0, top: 0, right: sourceBitmap.width, bottom: sourceBitmap.height }, "none");
      const referenceCanvas = new OffscreenCanvas(480, 800);
      const referenceContext = referenceCanvas.getContext("2d", { willReadFrequently: true });
      if (!referenceContext) throw new Error("Android reference canvas unavailable.");
      referenceContext.drawImage(androidBitmap, 0, 0);
      const android = referenceContext.getImageData(0, 0, 480, 800).data;
      let differingPixels = 0, maxChannelDelta = 0;
      for (let pixel = 0; pixel < 480 * 800; pixel++) {
        const offset = pixel * 4;
        let differs = false;
        for (let channel = 0; channel < 4; channel++) {
          const delta = Math.abs(browser[offset + channel]! - android[offset + channel]!);
          maxChannelDelta = Math.max(maxChannelDelta, delta);
          if (delta) differs = true;
        }
        if (differs) differingPixels++;
      }
      return { differingPixels, maxChannelDelta };
    } finally { sourceBitmap.close(); androidBitmap.close(); }
  }, { sourceBase64: source, androidBase64: androidFrame });
  expect(result.differingPixels, `max channel delta ${result.maxChannelDelta}`).toBe(0);
});

test("X3 textured worker sampler matches the Android API 35 transform trace", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url)).toString("base64");
  const trace = JSON.parse(readFileSync(new URL(
    "../tests/fixtures/hub-android-x3-textured-transform-trace-v1.json", import.meta.url), "utf8")) as {
      sourceSize: [number, number]; frameSize: [number, number]; sourceRect: [number, number, number, number];
      preQuantRgbaSha256: string;
    };
  const androidReference = readFileSync(new URL(
    "../tests/fixtures/hub-android-x3-textured-prequant-rgba-v1.bin", import.meta.url));
  expect(androidReference.byteLength).toBe(trace.frameSize[0] * trace.frameSize[1] * 4);
  expect(createHash("sha256").update(androidReference).digest("hex")).toBe(trace.preQuantRgbaSha256);
  const actualSha256 = await page.evaluate(async ({ sourceBase64, reference }) => {
    const decode = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([decode(sourceBase64)], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Android source parity canvas unavailable.");
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const samplerModulePath: string = "/src/tools/androidCanvasRaster.ts";
      const { renderAndroidCanvasSubset } = await import(samplerModulePath);
      const frame = renderAndroidCanvasSubset(
        new Uint8Array(pixels), bitmap.width, bitmap.height, reference.frameSize[0], reference.frameSize[1],
        { left: reference.sourceRect[0], top: reference.sourceRect[1], right: reference.sourceRect[2], bottom: reference.sourceRect[3] },
        "none", 0, 0, bitmap.width, bitmap.height,
      );
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", frame.buffer as ArrayBuffer));
      return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    } finally { bitmap.close(); }
  }, { sourceBase64: source, reference: trace });
  expect(actualSha256).toBe(trace.preQuantRgbaSha256);
});

test("worker original-page preview matches the Android canvas frame", async ({ page }) => {
  await page.goto("/");
  const result = await runWorkerXtcPage(page, {
    source: readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url)),
    format: "XTCH", title: "Synthetic frame parity", renderAlgorithm: "LEGACY", dither: true,
  });
  expect(result.originalPreview).not.toBeNull();
  const frame = readFileSync(new URL("../tests/fixtures/hub-android-rendered-line-art-x4-v1.png", import.meta.url));
  const differences = await page.evaluate(async ({ workerBase64, androidBase64 }) => {
    const decode = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const workerBitmap = await createImageBitmap(new Blob([decode(workerBase64)], { type: "image/png" }));
    const androidBitmap = await createImageBitmap(new Blob([decode(androidBase64)], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(480, 800), context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Frame comparison canvas unavailable.");
      context.drawImage(workerBitmap, 0, 0);
      const workerPixels = context.getImageData(0, 0, 480, 800).data;
      context.clearRect(0, 0, 480, 800);
      context.drawImage(androidBitmap, 0, 0);
      const androidPixels = context.getImageData(0, 0, 480, 800).data;
      let different = 0;
      for (let i = 0; i < workerPixels.length; i++) if (workerPixels[i] !== androidPixels[i]) different++;
      return different;
    } finally { workerBitmap.close(); androidBitmap.close(); }
  }, {
    workerBase64: result.originalPreview!.toString("base64"),
    androidBase64: frame.toString("base64"),
  });
  expect(differences).toBe(0);
});

test("isolates Android and Skia raster parity across row-by-row recovery frames", async ({ page, browserName }, testInfo) => {
  await page.goto("/");
  const matrix = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    cases: Array<{
      id: string; source: string; width: number; height: number; format: "XTC" | "XTCH";
      dither: boolean; renderAlgorithm: string; sourceFrames: number[][];
      renderedFrameOrientations: boolean[]; renderedFrames: Array<{ index: number; name: string; sha256: string }>;
      outputPages: Array<{ index: number; sha256: string }>;
    }>;
  };
  const android = matrix.cases.find(({ id }) => id === "row-inner-recovery-x4-xtch")!;
  const source = readFileSync(new URL(`../tests/fixtures/${android.source}`, import.meta.url));
  const expectedBook = readFileSync(new URL("../tests/fixtures/hub-android-row-inner-recovery-x4-xtch-book-v1.bin", import.meta.url));
  const expectedBookView = new DataView(expectedBook.buffer, expectedBook.byteOffset, expectedBook.byteLength);
  const expectedPageTable = Number(expectedBookView.getBigUint64(24, true));
  expect(android.renderedFrames).toHaveLength(android.sourceFrames.length);
  expect(android.renderedFrameOrientations).toHaveLength(android.sourceFrames.length);
  expect(android.outputPages).toHaveLength(android.sourceFrames.length);
  const frames = android.renderedFrames.map((rendered, index) => {
    const png = readFileSync(new URL(`../tests/fixtures/${rendered.name}`, import.meta.url));
    expect(createHash("sha256").update(png).digest("hex")).toBe(rendered.sha256);
    const record = expectedPageTable + index * 16;
    const pageOffset = Number(expectedBookView.getBigUint64(record, true));
    const pageLength = expectedBookView.getUint32(record + 8, true);
    const expectedPage = expectedBook.subarray(pageOffset, pageOffset + pageLength);
    expect(createHash("sha256").update(expectedPage).digest("hex")).toBe(android.outputPages[index]!.sha256);
    return { region: android.sourceFrames[index]!, landscape: android.renderedFrameOrientations[index]!, expectedBase64: png.toString("base64"), expectedPageBase64: expectedPage.toString("base64"), pageSha256: android.outputPages[index]!.sha256 };
  });
  const comparisons = await page.evaluate(async ({ sourceBase64, frames, androidFormat, androidDither, androidRenderAlgorithm }) => {
    const decode = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([decode(sourceBase64)], { type: "image/png" }));
    const result: Array<{ index: number; sourceRgbaSha256: string; skiaRgbaDifferences: number; canvasRgbaDifferences: number; canvasDifferenceBounds: [number, number, number, number] | null; firstCanvasDifferences: Array<{ x: number; y: number; expected: number[]; actual: number[] }>; differingRowCount: number; differingColumnCount: number; mostAffectedRows: Array<{ y: number; channels: number }>; mostAffectedColumns: Array<{ x: number; channels: number }>; smoothingVariantDifferences: Array<{ quality: string; rgbaChannels: number }>; canvasPageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> }; skiaPageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> }; androidFramePageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> }; highPrecisionRgbaDifferences: number; highPrecisionPageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null; matrixQ15RgbaDifferences: number; matrixQ15PageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null; matrixQ15PixelDeltas: Array<{ x: number; y: number; source: [number, number]; expected: number[]; actual: number[]; taps: number[] }>; matrixLowpRgbaDifferences: number; matrixLowpPageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null; matrixLowpSeparateRgbaDifferences: number; matrixLowpSeparatePageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null; scaleThenRotateRgbaDifferences: number; scaleThenRotatePageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null; skiaPageSha256: string; canvasPageSha256: string; geometrySelectedPageSha256: string }> = [];
    try {
      const sourceCanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
      if (!sourceContext) throw new Error("Android sampler source canvas is unavailable.");
      sourceContext.drawImage(bitmap, 0, 0);
      const sourcePixels = sourceContext.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const sourceRgbaCopy = new Uint8Array(sourcePixels.byteLength); sourceRgbaCopy.set(sourcePixels);
      const sourceRgbaSha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", sourceRgbaCopy.buffer)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const xtcModulePath = "/src/tools/xtc.ts";
      const { encodeXtcPage, quantizeGray } = await import(xtcModulePath);
      for (const [index, frame] of frames.entries()) {
        const [left, top, right, bottom] = frame.region;
        const viewWidth = frame.landscape ? 800 : 480, viewHeight = frame.landscape ? 480 : 800;
        const scale = Math.fround(Math.min(Math.fround(viewWidth / (right - left)), Math.fround(viewHeight / (bottom - top))));
        const drawWidth = Math.max(1, Math.min(viewWidth, Math.trunc(Math.fround((right - left) * scale))));
        const drawHeight = Math.max(1, Math.min(viewHeight, Math.trunc(Math.fround((bottom - top) * scale))));
        const x = Math.floor((viewWidth - drawWidth) / 2), y = Math.floor((viewHeight - drawHeight) / 2);
        const expectedBitmap = await createImageBitmap(new Blob([decode(frame.expectedBase64)], { type: "image/png" }));
        try {
          const expectedCanvas = new OffscreenCanvas(480, 800), expectedContext = expectedCanvas.getContext("2d", { willReadFrequently: true });
          const nativeCanvas = new OffscreenCanvas(480, 800), nativeContext = nativeCanvas.getContext("2d", { willReadFrequently: true });
          if (!expectedContext || !nativeContext) throw new Error("Android frame comparison canvas is unavailable.");
          expectedContext.drawImage(expectedBitmap, 0, 0);
          nativeContext.fillStyle = "white"; nativeContext.fillRect(0, 0, 480, 800);
          nativeContext.imageSmoothingEnabled = true; nativeContext.imageSmoothingQuality = "low";
          if (frame.landscape) {
            nativeContext.save(); nativeContext.translate(480, 0); nativeContext.rotate(Math.PI / 2);
          }
          nativeContext.drawImage(bitmap, left, top, right - left, bottom - top, x, y, drawWidth, drawHeight);
          if (frame.landscape) nativeContext.restore();
          const expected = expectedContext.getImageData(0, 0, 480, 800).data;
          const native = nativeContext.getImageData(0, 0, 480, 800).data;
          const sampled = new Uint8ClampedArray(480 * 800 * 4);
          for (let pixel = 0; pixel < 480 * 800; pixel++) sampled.set([255, 255, 255, 255], pixel * 4);
          for (let py = 0; py < 800; py++) for (let px = 0; px < 480; px++) {
            const viewX = frame.landscape ? py : px, viewY = frame.landscape ? 479 - px : py;
            if (viewX < x || viewX >= x + drawWidth || viewY < y || viewY >= y + drawHeight) continue;
            const sx = Math.max(left, Math.min(right - 1, left + (viewX - x + 0.5) * (right - left) / drawWidth - 0.5));
            const sy = Math.max(top, Math.min(bottom - 1, top + (viewY - y + 0.5) * (bottom - top) / drawHeight - 0.5));
            const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(right - 1, x0 + 1), y1 = Math.min(bottom - 1, y0 + 1);
            const wx = Math.max(0, Math.min(15, Math.floor((sx - x0) * 16)));
            const wy = Math.max(0, Math.min(15, Math.floor((sy - y0) * 16)));
            const cross = wx * wy;
            const weights = [256 - 16 * wy - 16 * wx + cross, 16 * wx - cross, 16 * wy - cross, cross];
            const coords = [y0 * bitmap.width + x0, y0 * bitmap.width + x1, y1 * bitmap.width + x0, y1 * bitmap.width + x1];
            const at = (py * 480 + px) * 4;
            for (let channel = 0; channel < 3; channel++) sampled[at + channel] = Math.floor(coords.reduce((sum, sourcePixel, weightIndex) =>
              sum + sourcePixels[sourcePixel * 4 + channel]! * weights[weightIndex]!, 0) / 256);
            sampled[at + 3] = 255;
          }
          const smoothingVariantDifferences: Array<{ quality: string; rgbaChannels: number }> = [];
          if (frame.landscape) {
            for (const quality of ["none", "medium", "high"] as const) {
              const variant = new OffscreenCanvas(480, 800), variantContext = variant.getContext("2d", { willReadFrequently: true });
              if (!variantContext) throw new Error("Rotated sampling variant canvas is unavailable.");
              variantContext.fillStyle = "white"; variantContext.fillRect(0, 0, 480, 800);
              variantContext.imageSmoothingEnabled = quality !== "none";
              variantContext.imageSmoothingQuality = quality === "none" ? "low" : quality;
              variantContext.save(); variantContext.translate(480, 0); variantContext.rotate(Math.PI / 2);
              variantContext.drawImage(bitmap, left, top, right - left, bottom - top, x, y, drawWidth, drawHeight);
              variantContext.restore();
              const variantPixels = variantContext.getImageData(0, 0, 480, 800).data;
              let rgbaChannels = 0;
              for (let offset = 0; offset < expected.length; offset++) if (variantPixels[offset] !== expected[offset]) rgbaChannels++;
              smoothingVariantDifferences.push({ quality, rgbaChannels });
            }
          }
          let rawRgbaDifferences = 0, canvasRgbaDifferences = 0;
          let minX = 480, minY = 800, maxX = -1, maxY = -1;
          const rowChannels = new Uint16Array(800), columnChannels = new Uint16Array(480);
          const firstCanvasDifferences: Array<{ x: number; y: number; expected: number[]; actual: number[] }> = [];
          for (let pixel = 0; pixel < 480 * 800; pixel++) {
            const offset = pixel * 4, x = pixel % 480, y = Math.floor(pixel / 480);
            for (let channel = 0; channel < 4; channel++) {
              if (sampled[offset + channel] !== expected[offset + channel]) rawRgbaDifferences++;
              if (native[offset + channel] !== expected[offset + channel]) {
                canvasRgbaDifferences++;
                rowChannels[y]! += 1;
                columnChannels[x]! += 1;
              }
            }
            if (native[offset] !== expected[offset] || native[offset + 1] !== expected[offset + 1] || native[offset + 2] !== expected[offset + 2] || native[offset + 3] !== expected[offset + 3]) {
              minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
              if (firstCanvasDifferences.length < 8) firstCanvasDifferences.push({ x, y,
                expected: [expected[offset]!, expected[offset + 1]!, expected[offset + 2]!, expected[offset + 3]!],
                actual: [native[offset]!, native[offset + 1]!, native[offset + 2]!, native[offset + 3]!] });
            }
          }
          const gray = new Uint8Array(480 * 800), canvasGray = new Uint8Array(480 * 800);
          for (let pixel = 0; pixel < gray.length; pixel++) {
            const at = pixel * 4;
            gray[pixel] = Math.trunc((sampled[at]! * 299 + sampled[at + 1]! * 587 + sampled[at + 2]! * 114) / 1000);
            canvasGray[pixel] = Math.trunc((native[at]! * 299 + native[at + 1]! * 587 + native[at + 2]! * 114) / 1000);
          }
          const hex = async (bytes: Uint8Array) => {
            const owned = new Uint8Array(bytes.byteLength); owned.set(bytes);
            return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", owned.buffer as ArrayBuffer)), (byte) => byte.toString(16).padStart(2, "0")).join("");
          };
          const depth = androidFormat === "XTC" ? 1 : 2;
          const algorithm = androidRenderAlgorithm as "LEGACY" | "FLOYD_STEINBERG" | "ATKINSON" | "BAYER_8X8" | "THRESHOLD";
          const skiaPage = encodeXtcPage(quantizeGray(480, 800, gray, depth, algorithm, androidDither), androidFormat);
          const canvasPage = encodeXtcPage(quantizeGray(480, 800, canvasGray, depth, algorithm, androidDither), androidFormat);
          const androidFrameGray = new Uint8Array(480 * 800);
          for (let pixel = 0; pixel < androidFrameGray.length; pixel++) {
            const at = pixel * 4;
            androidFrameGray[pixel] = Math.trunc((expected[at]! * 299 + expected[at + 1]! * 587 + expected[at + 2]! * 114) / 1000);
          }
          const androidFramePage = encodeXtcPage(quantizeGray(480, 800, androidFrameGray, depth, algorithm, androidDither), androidFormat);
          const expectedPage = decode(frame.expectedPageBase64);
          const pageDiffs = (actual: Uint8Array) => {
            let differingBytes = 0;
            const samples: Array<{ offset: number; expected: number; actual: number }> = [];
            for (let offset = 0; offset < expectedPage.length; offset++) if (actual[offset] !== expectedPage[offset]) {
              differingBytes++;
              if (samples.length < 8) samples.push({ offset, expected: expectedPage[offset]!, actual: actual[offset]! });
            }
            return { differingBytes, samples };
          };
          let highPrecisionRgbaDifferences = 0;
          let highPrecisionPageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null = null;
          let matrixQ15RgbaDifferences = 0;
          let matrixQ15PageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null = null;
          let matrixQ15PixelDeltas: Array<{ x: number; y: number; source: [number, number]; expected: number[]; actual: number[]; taps: number[] }> = [];
          let matrixLowpRgbaDifferences = 0;
          let matrixLowpPageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null = null;
          let matrixLowpSeparateRgbaDifferences = 0;
          let matrixLowpSeparatePageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null = null;
          let scaleThenRotateRgbaDifferences = 0;
          let scaleThenRotatePageDiffs: { differingBytes: number; samples: Array<{ offset: number; expected: number; actual: number }> } | null = null;
          if (frame.landscape) {
            const sampled = new Uint8ClampedArray(480 * 800 * 4);
            for (let i = 0; i < 480 * 800; i++) sampled.set([255, 255, 255, 255], i * 4);
            for (let py = 0; py < 800; py++) for (let px = 0; px < 480; px++) {
              const viewX = py, viewY = 479 - px;
              if (viewX < x || viewX >= x + drawWidth || viewY < y || viewY >= y + drawHeight) continue;
              const sx = Math.max(left, Math.min(right - 1, left + (viewX - x + 0.5) * (right - left) / drawWidth - 0.5));
              const sy = Math.max(top, Math.min(bottom - 1, top + (viewY - y + 0.5) * (bottom - top) / drawHeight - 0.5));
              const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(right - 1, x0 + 1), y1 = Math.min(bottom - 1, y0 + 1);
              const wx = Math.max(0, Math.min(255, Math.round((sx - x0) * 256))), wy = Math.max(0, Math.min(255, Math.round((sy - y0) * 256)));
              const cross = wx * wy, weights = [65536 - 256 * wy - 256 * wx + cross, 256 * wx - cross, 256 * wy - cross, cross];
              const coordinates = [y0 * bitmap.width + x0, y0 * bitmap.width + x1, y1 * bitmap.width + x0, y1 * bitmap.width + x1];
              const offset = (py * 480 + px) * 4;
              for (let channel = 0; channel < 3; channel++) {
                sampled[offset + channel] = Math.floor(coordinates.reduce((sum, sourcePixel, weightIndex) => sum + sourcePixels[sourcePixel * 4 + channel]! * weights[weightIndex]!, 0) / 65536);
                if (sampled[offset + channel] !== expected[offset + channel]) highPrecisionRgbaDifferences++;
              }
              sampled[offset + 3] = 255;
            }
            const highPrecisionGray = new Uint8Array(480 * 800);
            for (let i = 0; i < highPrecisionGray.length; i++) {
              const at = i * 4;
              highPrecisionGray[i] = Math.trunc((sampled[at]! * 299 + sampled[at + 1]! * 587 + sampled[at + 2]! * 114) / 1000);
            }
            const highPrecisionPage = encodeXtcPage(quantizeGray(480, 800, highPrecisionGray, depth, algorithm, androidDither), androidFormat);
            highPrecisionPageDiffs = pageDiffs(highPrecisionPage);

            // Reproduce SkMatrix::setRectToRect + affine inverse before the
            // Android 15 Q15 sampler. Direct ratio interpolation above is a
            // separate candidate; the reference maps device pixel centers
            // through its rounded inverse matrix.
            const f = Math.fround;
            const scaleX = f(drawWidth / (right - left)), scaleY = f(drawHeight / (bottom - top));
            const tx = f(x - f(left * scaleX)), ty = f(y - f(top * scaleY));
            // Match SkMatrix::invertNonIdentity / ComputeInv for this affine
            // quarter-turn transform: the determinant and cofactors are
            // evaluated in double precision from float matrix coefficients,
            // then each inverse coefficient is stored as a float. The
            // transform trace records the same inverse from API 35 Canvas.
            const matrixA = 0, matrixC = f(-scaleY), matrixTx = f(480 - ty);
            const matrixB = scaleX, matrixD = 0, matrixTy = tx;
            const determinant = matrixA * matrixD - matrixB * matrixC;
            const invDeterminant = 1 / determinant;
            const invX = f(matrixD * invDeterminant), invSkewX = f(-matrixC * invDeterminant);
            const invTx = f((matrixC * matrixTy - matrixD * matrixTx) * invDeterminant);
            const invY = f(-matrixB * invDeterminant), invSkewY = f(matrixA * invDeterminant);
            const invTy = f((matrixB * matrixTx - matrixA * matrixTy) * invDeterminant);
            const matrixQ15 = new Uint8ClampedArray(480 * 800 * 4);
            for (let i = 0; i < 480 * 800; i++) matrixQ15.set([255, 255, 255, 255], i * 4);
            for (let py = 0; py < 800; py++) for (let px = 0; px < 480; px++) {
              const deviceX = f(px + 0.5), deviceY = f(py + 0.5);
              const virtualX = deviceY, virtualY = f(480 - deviceX);
              if (virtualX < x || virtualX >= x + drawWidth || virtualY < y || virtualY >= y + drawHeight) continue;
              const sourceX = f(f(deviceX * invX) + f(deviceY * invSkewX) + invTx);
              const sourceY = f(f(deviceX * invY) + f(deviceY * invSkewY) + invTy);
              const qx = Math.floor(f(f(65536 * sourceX) + 0.5)) - 32768;
              const qy = Math.floor(f(f(65536 * sourceY) + 0.5)) - 32768;
              const sx = qx >> 16, sy = qy >> 16;
              const qtx = ((qx ^ 0x8000) << 16) >> 16, qty = ((qy ^ 0x8000) << 16) >> 16;
              const x0 = Math.max(0, Math.min(bitmap.width - 1, sx)), x1 = Math.max(0, Math.min(bitmap.width - 1, sx + 1));
              const y0 = Math.max(0, Math.min(bitmap.height - 1, sy)), y1 = Math.max(0, Math.min(bitmap.height - 1, sy + 1));
              const scaledMult = (a: number, b: number) => (a * b + (1 << 14)) >> 15;
              const lerpX = (a: number, b: number) => {
                const product = scaledMult(qtx, (b - a) << 7);
                return (((((a + b) << 7) + product + 1) & 0xffff) >>> 1);
              };
              const lerpY = (a: number, b: number) => {
                const product = scaledMult(qty, b - a);
                return ((((a + b) + product + 0x80) & 0xffff) >>> 8);
              };
              const out = (py * 480 + px) * 4;
              for (let channel = 0; channel < 3; channel++) {
                const a = sourcePixels[(y0 * bitmap.width + x0) * 4 + channel]!;
                const b = sourcePixels[(y0 * bitmap.width + x1) * 4 + channel]!;
                const c = sourcePixels[(y1 * bitmap.width + x0) * 4 + channel]!;
                const d = sourcePixels[(y1 * bitmap.width + x1) * 4 + channel]!;
                matrixQ15[out + channel] = lerpY(lerpX(a, b), lerpX(c, d));
              }
              matrixQ15[out + 3] = 255;
              if (matrixQ15PixelDeltas.length < 8 && [0, 1, 2].some((channel) => matrixQ15[out + channel] !== expected[out + channel])) {
                matrixQ15PixelDeltas.push({ x: px, y: py, source: [sourceX, sourceY],
                  expected: Array.from(expected.subarray(out, out + 4)), actual: Array.from(matrixQ15.subarray(out, out + 4)),
                  taps: [y0 * bitmap.width + x0, y0 * bitmap.width + x1, y1 * bitmap.width + x0, y1 * bitmap.width + x1] });
              }
            }
            const matrixQ15Gray = new Uint8Array(480 * 800);
            for (let i = 0; i < matrixQ15Gray.length; i++) {
              const at = i * 4;
              matrixQ15Gray[i] = Math.trunc((matrixQ15[at]! * 299 + matrixQ15[at + 1]! * 587 + matrixQ15[at + 2]! * 114) / 1000);
            }
            const matrixQ15Page = encodeXtcPage(quantizeGray(480, 800, matrixQ15Gray, depth, algorithm, androidDither), androidFormat);
            matrixQ15PageDiffs = pageDiffs(matrixQ15Page);
            for (let pixel = 0; pixel < 480 * 800; pixel++) for (let channel = 0; channel < 3; channel++) {
              if (matrixQ15[pixel * 4 + channel] !== expected[pixel * 4 + channel]) matrixQ15RgbaDifferences++;
            }
            const matrixLowp = new Uint8ClampedArray(480 * 800 * 4);
            const matrixLowpSeparate = new Uint8ClampedArray(480 * 800 * 4);
            for (let i = 0; i < 480 * 800; i++) matrixLowp.set([255, 255, 255, 255], i * 4);
            for (let i = 0; i < 480 * 800; i++) matrixLowpSeparate.set([255, 255, 255, 255], i * 4);
            for (let py = 0; py < 800; py++) for (let px = 0; px < 480; px++) {
              const deviceX = f(px + 0.5), deviceY = f(py + 0.5);
              const virtualX = deviceY, virtualY = f(480 - deviceX);
              if (virtualX < x || virtualX >= x + drawWidth || virtualY < y || virtualY >= y + drawHeight) continue;
              const cx = f(deviceY * invX + invTx), cy = f(deviceX * invY + invTy);
              const fx = f(f(cx + 0.5) - Math.floor(f(cx + 0.5)));
              const fy = f(f(cy + 0.5) - Math.floor(f(cy + 0.5)));
              const xIndices = [Math.max(0, Math.min(bitmap.width - 1, Math.floor(f(cx - 0.5)))), Math.max(0, Math.min(bitmap.width - 1, Math.floor(f(cx + 0.5))))];
              const yIndices = [Math.max(0, Math.min(bitmap.height - 1, Math.floor(f(cy - 0.5)))), Math.max(0, Math.min(bitmap.height - 1, Math.floor(f(cy + 0.5))))];
              const out = (py * 480 + px) * 4;
              for (let channel = 0; channel < 3; channel++) {
                let value = f(0), separate = f(0);
                for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) {
                  const sampleX = xIndices[ix]!, sampleY = yIndices[iy]!;
                  const sourceValue = f(sourcePixels[(sampleY * bitmap.width + sampleX) * 4 + channel]! * f(1 / 255));
                  const wx = ix ? fx : f(1 - fx), wy = iy ? fy : f(1 - fy);
                  const area = f(wx * wy);
                  value = f(value + sourceValue * area);
                  separate = f(separate + f(sourceValue * area));
                }
                matrixLowp[out + channel] = Math.max(0, Math.min(255, Math.round(f(value * 255))));
                matrixLowpSeparate[out + channel] = Math.max(0, Math.min(255, Math.round(f(separate * 255))));
              }
              matrixLowp[out + 3] = 255;
              matrixLowpSeparate[out + 3] = 255;
            }
            const matrixLowpGray = new Uint8Array(480 * 800);
            for (let i = 0; i < matrixLowpGray.length; i++) {
              const at = i * 4;
              matrixLowpGray[i] = Math.trunc((matrixLowp[at]! * 299 + matrixLowp[at + 1]! * 587 + matrixLowp[at + 2]! * 114) / 1000);
            }
            const matrixLowpPage = encodeXtcPage(quantizeGray(480, 800, matrixLowpGray, depth, algorithm, androidDither), androidFormat);
            matrixLowpPageDiffs = pageDiffs(matrixLowpPage);
            const matrixLowpSeparateGray = new Uint8Array(480 * 800);
            for (let i = 0; i < matrixLowpSeparateGray.length; i++) {
              const at = i * 4;
              matrixLowpSeparateGray[i] = Math.trunc((matrixLowpSeparate[at]! * 299 + matrixLowpSeparate[at + 1]! * 587 + matrixLowpSeparate[at + 2]! * 114) / 1000);
            }
            const matrixLowpSeparatePage = encodeXtcPage(quantizeGray(480, 800, matrixLowpSeparateGray, depth, algorithm, androidDither), androidFormat);
            matrixLowpSeparatePageDiffs = pageDiffs(matrixLowpSeparatePage);
            for (let pixel = 0; pixel < 480 * 800; pixel++) for (let channel = 0; channel < 3; channel++) {
              if (matrixLowp[pixel * 4 + channel] !== expected[pixel * 4 + channel]) matrixLowpRgbaDifferences++;
              if (matrixLowpSeparate[pixel * 4 + channel] !== expected[pixel * 4 + channel]) matrixLowpSeparateRgbaDifferences++;
            }

            // Android draws into the rotated virtual landscape page. This
            // diagnostic splits the operation into filtering first and a
            // pixel-exact quarter turn to identify transform/filter ordering.
            const landscapeCanvas = new OffscreenCanvas(800, 480);
            const landscapeContext = landscapeCanvas.getContext("2d", { willReadFrequently: true });
            if (!landscapeContext) throw new Error("Landscape diagnostic canvas is unavailable.");
            landscapeContext.fillStyle = "white"; landscapeContext.fillRect(0, 0, 800, 480);
            landscapeContext.drawImage(bitmap, left, top, right - left, bottom - top, x, y, drawWidth, drawHeight);
            const landscapePixels = landscapeContext.getImageData(0, 0, 800, 480).data;
            const rotatedPixels = new Uint8ClampedArray(480 * 800 * 4);
            for (let sourceY = 0; sourceY < 480; sourceY++) for (let sourceX = 0; sourceX < 800; sourceX++) {
              const sourceOffset = (sourceY * 800 + sourceX) * 4;
              const targetOffset = (sourceX * 480 + (479 - sourceY)) * 4;
              rotatedPixels.set(landscapePixels.subarray(sourceOffset, sourceOffset + 4), targetOffset);
            }
            for (let offset = 0; offset < expected.length; offset++) {
              if (rotatedPixels[offset] !== expected[offset]) scaleThenRotateRgbaDifferences++;
            }
            const rotatedGray = new Uint8Array(480 * 800);
            for (let i = 0; i < rotatedGray.length; i++) {
              const at = i * 4;
              rotatedGray[i] = Math.trunc((rotatedPixels[at]! * 299 + rotatedPixels[at + 1]! * 587 + rotatedPixels[at + 2]! * 114) / 1000);
            }
            scaleThenRotatePageDiffs = pageDiffs(encodeXtcPage(quantizeGray(480, 800, rotatedGray, depth, algorithm, androidDither), androidFormat));
          }
          // Assert the production deterministic sampler for both portrait and
          // rotated row frames. Native Canvas remains diagnostic-only here:
          // WebKit's native rotated drawImage is known to differ from Android.
          const samplerModulePath = "/src/tools/androidCanvasRaster.ts";
          const { renderAndroidCanvasSubset } = await import(samplerModulePath);
          const productionFrame = renderAndroidCanvasSubset(sourcePixels, bitmap.width, bitmap.height, 480, 800,
            { left, top, right, bottom }, frame.landscape ? "clockwise" : "none", 0, 0, bitmap.width, bitmap.height);
          const productionGray = new Uint8Array(480 * 800);
          for (let pixel = 0; pixel < productionGray.length; pixel++) {
            const at = pixel * 4;
            productionGray[pixel] = Math.trunc((productionFrame[at]! * 299 + productionFrame[at + 1]! * 587 + productionFrame[at + 2]! * 114) / 1000);
          }
          const geometrySelectedGray = productionGray;
          const geometrySelectedPage = encodeXtcPage(quantizeGray(480, 800, geometrySelectedGray, depth, algorithm, androidDither), androidFormat);
          const canvasPageDiffs = pageDiffs(canvasPage), skiaPageDiffs = pageDiffs(skiaPage), androidFramePageDiffs = pageDiffs(androidFramePage);
          const differingRows = Array.from(rowChannels, (channels, y) => ({ y, channels })).filter(({ channels }) => channels > 0);
          const differingColumns = Array.from(columnChannels, (channels, x) => ({ x, channels })).filter(({ channels }) => channels > 0);
          result.push({ index, sourceRgbaSha256, skiaRgbaDifferences: rawRgbaDifferences, canvasRgbaDifferences,
            canvasDifferenceBounds: maxX < 0 ? null : [minX, minY, maxX, maxY], firstCanvasDifferences,
            differingRowCount: index === 1 ? differingRows.length : 0,
            differingColumnCount: index === 1 ? differingColumns.length : 0,
            mostAffectedRows: index === 1 ? differingRows.sort((a, b) => b.channels - a.channels).slice(0, 8) : [],
            mostAffectedColumns: index === 1 ? differingColumns.sort((a, b) => b.channels - a.channels).slice(0, 8) : [],
            smoothingVariantDifferences,
            canvasPageDiffs, skiaPageDiffs, androidFramePageDiffs, highPrecisionRgbaDifferences, highPrecisionPageDiffs,
            matrixQ15RgbaDifferences, matrixQ15PageDiffs, matrixQ15PixelDeltas,
            matrixLowpRgbaDifferences, matrixLowpPageDiffs, matrixLowpSeparateRgbaDifferences, matrixLowpSeparatePageDiffs,
            scaleThenRotateRgbaDifferences, scaleThenRotatePageDiffs,
            skiaPageSha256: await hex(skiaPage), canvasPageSha256: await hex(canvasPage), geometrySelectedPageSha256: await hex(geometrySelectedPage) });
        } finally { expectedBitmap.close(); }
      }
    } finally { bitmap.close(); }
    return result;
  }, { sourceBase64: source.toString("base64"), frames, androidFormat: android.format, androidDither: android.dither, androidRenderAlgorithm: android.renderAlgorithm });
  // Emit diagnostics before parity assertions so a failing WebKit comparison
  // still leaves its measurements in the CI notice and Playwright artifact.
  const summary = JSON.stringify({ browserName, frames: comparisons });
  console.info(`Android row-recovery sampler diagnostic: ${summary}`);
  if (process.env.GITHUB_ACTIONS === "true") for (const frame of comparisons) {
    console.log(`::notice title=Android sampling frame ${frame.index} diagnostics::${JSON.stringify({
      sourceRgbaSha256: frame.sourceRgbaSha256,
      skiaRgbaDifferences: frame.skiaRgbaDifferences,
      canvasRgbaDifferences: frame.canvasRgbaDifferences,
      canvasDifferenceBounds: frame.canvasDifferenceBounds,
      firstCanvasDifferences: frame.firstCanvasDifferences,
      differingRowCount: frame.differingRowCount,
      differingColumnCount: frame.differingColumnCount,
      mostAffectedRows: frame.mostAffectedRows,
      mostAffectedColumns: frame.mostAffectedColumns,
      canvasPageDiffBytes: frame.canvasPageDiffs.differingBytes,
      canvasPageDiffSamples: frame.canvasPageDiffs.samples,
      skiaPageDiffBytes: frame.skiaPageDiffs.differingBytes,
      skiaPageDiffSamples: frame.skiaPageDiffs.samples,
      scaleThenRotateRgbaDifferences: frame.scaleThenRotateRgbaDifferences,
      scaleThenRotatePageDiffBytes: frame.scaleThenRotatePageDiffs?.differingBytes ?? null,
    })}`);
  }
  await testInfo.attach("android-row-recovery-raster-diagnostic.json", {
    body: Buffer.from(JSON.stringify({ browserName, hubCommit: "b5edb30235bdf7bb431b03434e708ee856158dbb", frames: comparisons }, null, 2)),
    contentType: "application/json",
  });
  expect(comparisons).toHaveLength(frames.length);
  expect([...new Set(comparisons.map(({ sourceRgbaSha256 }) => sourceRgbaSha256))])
    .toEqual(["cf20596a5b98de2225932e94de7f1a248617b92e2913b6c4aa692e01eb42157e"]);
  expect(comparisons.map(({ geometrySelectedPageSha256 }) => geometrySelectedPageSha256), JSON.stringify(comparisons))
    .toEqual(frames.map(({ pageSha256 }) => pageSha256));
  if (browserName === "chromium") {
    expect(comparisons.map(({ canvasRgbaDifferences }) => canvasRgbaDifferences), JSON.stringify(comparisons)).toEqual(frames.map(() => 0));
    expect(comparisons.map(({ canvasPageSha256 }) => canvasPageSha256)).toEqual(frames.map(({ pageSha256 }) => pageSha256));
  }
});

test("Android API 35 sampler matches both inner-recovery row frame references", async ({ page }) => {
  await page.goto("/");
  const matrix = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    cases: Array<{ id: string; source: string; width: number; height: number; renderedFrames: Array<{ name: string }>;
      sourceFrames?: number[][]; renderedGeometry?: { sourceRegions: number[][]; rotated: boolean[] } }>;
  };
  const item = matrix.cases.find(({ id }) => id === "row-inner-recovery-x4-xtch")!;
  {
    const source = readFileSync(new URL(`../tests/fixtures/${item.source}`, import.meta.url)).toString("base64");
    const regions = item.sourceFrames ?? item.renderedGeometry!.sourceRegions;
    const rotations = item.renderedGeometry?.rotated ?? [false, true];
    const references = item.renderedFrames.map(({ name }) => readFileSync(new URL(`../tests/fixtures/${name}`, import.meta.url)).toString("base64"));
    const mismatches = await page.evaluate(async ({ sourceBase64, regions, rotations, references, width, height }) => {
      const modulePath = "/src/tools/androidCanvasRaster.ts";
      const { renderAndroidCanvasSubset } = await import(/* @vite-ignore */ modulePath);
      const bytes = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes(sourceBase64)], { type: "image/png" }));
      try {
        const output: Array<{ difference: number; samples: Array<{ x: number; y: number; expected: number[]; actual: number[] }> }> = [];
        for (let index = 0; index < regions.length; index++) {
          const [left, top, right, bottom] = regions[index]!;
          const cropLeft = Math.max(0, Math.floor(left) - 1), cropTop = Math.max(0, Math.floor(top) - 1);
          const cropRight = Math.min(bitmap.width, Math.ceil(right) + 1), cropBottom = Math.min(bitmap.height, Math.ceil(bottom) + 1);
          const cropWidth = cropRight - cropLeft, cropHeight = cropBottom - cropTop;
          const sourceCanvas = new OffscreenCanvas(cropWidth, cropHeight);
          const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true })!;
          sourceContext.drawImage(bitmap, cropLeft, cropTop, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
          const sourcePixels = sourceContext.getImageData(0, 0, cropWidth, cropHeight).data;
          const expectedBitmap = await createImageBitmap(new Blob([bytes(references[index]!)], { type: "image/png" }));
          try {
            const expectedCanvas = new OffscreenCanvas(width, height);
            const expectedContext = expectedCanvas.getContext("2d", { willReadFrequently: true })!;
            expectedContext.drawImage(expectedBitmap, 0, 0);
            const expected = expectedContext.getImageData(0, 0, width, height).data;
            const actual = renderAndroidCanvasSubset(sourcePixels, cropWidth, cropHeight, width, height,
              { left, top, right, bottom }, rotations[index] ? "clockwise" : "none", cropLeft, cropTop, bitmap.width, bitmap.height);
            let difference = 0;
            const samples: Array<{ x: number; y: number; expected: number[]; actual: number[] }> = [];
            for (let pixel = 0; pixel < width * height; pixel++) {
              const offset = pixel * 4;
              if (actual[offset] !== expected[offset] || actual[offset + 1] !== expected[offset + 1] || actual[offset + 2] !== expected[offset + 2] || actual[offset + 3] !== expected[offset + 3]) {
                difference += 1;
                if (samples.length < 5) samples.push({ x: pixel % width, y: Math.floor(pixel / width),
                  expected: Array.from(expected.subarray(offset, offset + 4)), actual: Array.from(actual.subarray(offset, offset + 4)) });
              }
            }
            output.push({ difference, samples });
          } finally { expectedBitmap.close(); }
        }
        return output;
      } finally { bitmap.close(); }
    }, { sourceBase64: source, regions, rotations, references, width: item.width, height: item.height });
    expect(mismatches.map(({ difference }) => difference), `${item.id} RGBA pixel differences ${JSON.stringify(mismatches)}`)
      .toEqual(item.renderedFrames.map(() => 0));
  }
});

test("isolates WebKit sampling from Android quantization on oversized row views", async ({ page, browserName }, testInfo) => {
  await page.goto("/");
  const matrix = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    cases: Array<{ id: string; source: string; width: number; height: number; format: "XTCH"; dither: boolean; renderAlgorithm: string;
      renderedFrames: Array<{ name: string; sha256: string }>; renderedGeometry: { sourceRegions: number[][]; rotated: boolean[] }; outputPages: Array<{ sha256: string }> }>;
  };
  const golden = matrix.cases.find(({ id }) => id === "oversized-row-x4-xtch-landscape-enlarge")!;
  expect(golden.renderedFrames).toHaveLength(golden.outputPages.length);
  expect(golden.renderedGeometry.sourceRegions).toHaveLength(golden.outputPages.length);
  expect(golden.renderedGeometry.rotated).toEqual(golden.outputPages.map(() => true));
  const source = readFileSync(new URL(`../tests/fixtures/${golden.source}`, import.meta.url));
  const frames = golden.renderedFrames.map((frame, index) => {
    const png = readFileSync(new URL(`../tests/fixtures/${frame.name}`, import.meta.url));
    expect(createHash("sha256").update(png).digest("hex")).toBe(frame.sha256);
    return { png: png.toString("base64"), region: golden.renderedGeometry.sourceRegions[index]! };
  });
  const result = await page.evaluate(async ({ sourceBase64, frames }) => {
    const bytes = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const sourceBitmap = await createImageBitmap(new Blob([bytes(sourceBase64)], { type: "image/png" }));
    try {
      const output = [];
      for (const frame of frames) {
        const expectedBitmap = await createImageBitmap(new Blob([bytes(frame.png)], { type: "image/png" }));
        try {
          const expectedCanvas = new OffscreenCanvas(480, 800), expectedContext = expectedCanvas.getContext("2d", { willReadFrequently: true });
          if (!expectedContext) throw new Error("Android row compare canvas is unavailable.");
          expectedContext.drawImage(expectedBitmap, 0, 0);
          const [left, top, right, bottom] = frame.region;
          const viewWidth = 800, viewHeight = 480;
          const scale = Math.fround(Math.min(Math.fround(viewWidth / (right - left)), Math.fround(viewHeight / (bottom - top))));
          const drawWidth = Math.max(1, Math.min(viewWidth, Math.trunc(Math.fround((right - left) * scale))));
          const drawHeight = Math.max(1, Math.min(viewHeight, Math.trunc(Math.fround((bottom - top) * scale))));
          const x = Math.floor((viewWidth - drawWidth) / 2), y = Math.floor((viewHeight - drawHeight) / 2);
          const expected = expectedContext.getImageData(0, 0, 480, 800).data;
          for (const quality of ["low", "medium", "high", "low-staged-rotation", "skia-api35-rasterpipeline", "skia-api35-rasterpipeline-separate", "skia-api35-rasterpipeline-fixed-highp"] as const) {
            const canvas = new OffscreenCanvas(480, 800), context = canvas.getContext("2d", { willReadFrequently: true });
            if (!context) throw new Error("Android row compare canvas is unavailable.");
            let pipelineValues: Float32Array | undefined;
            if (quality.startsWith("skia-api35-rasterpipeline")) {
              // Android 15's active SkImageShader path has a clamp 8888
              // RasterPipeline sampler. Model its lowp bilerp: device pixel
              // centers, inverse CTM*RectToRect map, +/-0.5 taps, area weights,
              // normalized 8888 channels and round-to-unorm output. Diagnostic
              // only: no production renderer or acceptance threshold changes.
              const sourceCanvas = new OffscreenCanvas(sourceBitmap.width, sourceBitmap.height);
              const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
              if (!sourceContext) throw new Error("API 35 RasterPipeline source canvas is unavailable.");
              sourceContext.drawImage(sourceBitmap, 0, 0);
              const pixels = sourceContext.getImageData(0, 0, sourceBitmap.width, sourceBitmap.height).data;
              const output = new Uint8ClampedArray(480 * 800 * 4);
              pipelineValues = new Float32Array(480 * 800);
              for (let i = 0; i < 480 * 800; i++) output.set([255, 255, 255, 255], i * 4);
              const f = Math.fround;
              const scaleX = f(drawWidth / (right - left)), scaleY = f(drawHeight / (bottom - top));
              const tx = f(x - f(left * scaleX)), ty = f(y - f(top * scaleY));
              // Match SkMatrix's general affine inverse: double determinant
              // and cofactors, then one conversion of each coefficient to f32.
              const totalTx = f(480 - ty), determinant = scaleX * scaleY, invDeterminant = 1 / determinant;
              const invX = f(scaleY * invDeterminant), invY = f(-scaleX * invDeterminant);
              const invTx = f((-scaleY * tx) * invDeterminant), invTy = f((scaleX * totalTx) * invDeterminant);
              const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
              const frac = (value: number) => value - Math.floor(value);
              for (let py = 0; py < 800; py++) for (let px = 0; px < 480; px++) {
                if (px < 480 - (y + drawHeight) || px >= 480 - y || py < x || py >= x + drawWidth) continue;
                const deviceX = f(px + 0.5), deviceY = f(py + 0.5);
                const sourceX = f(deviceY * invX + invTx), sourceY = f(deviceX * invY + invTy);
                const x0 = clamp(Math.floor(sourceX - 0.5), sourceBitmap.width - 1), x1 = clamp(x0 + 1, sourceBitmap.width - 1);
                const y0 = clamp(Math.floor(sourceY - 0.5), sourceBitmap.height - 1), y1 = clamp(y0 + 1, sourceBitmap.height - 1);
                const fx = f(frac(f(sourceX + 0.5))), fy = f(frac(f(sourceY + 0.5)));
                const at = (py * 480 + px) * 4;
                if (quality.endsWith("-fixed-highp")) {
                  // Source-faithful Android 15 SkRasterPipeline highp path:
                  // quantize coordinates to 16.16, derive Q15 interpolation
                  // weights, then apply its rounded horizontal and vertical
                  // constrained-add stages. This is diagnostic only.
                  const qx = Math.floor(f(f(65536 * sourceX) + 0.5)) - 32768;
                  const qy = Math.floor(f(f(65536 * sourceY) + 0.5)) - 32768;
                  const ix = qx >> 16, iy = qy >> 16;
                  const txRaw = (qx ^ 0x8000) & 0xffff, tyRaw = (qy ^ 0x8000) & 0xffff;
                  const tx = (txRaw << 16) >> 16, ty = (tyRaw << 16) >> 16;
                  const leftX = clamp(ix, sourceBitmap.width - 1), rightX = clamp(ix + 1, sourceBitmap.width - 1);
                  const topY = clamp(iy, sourceBitmap.height - 1), bottomY = clamp(iy + 1, sourceBitmap.height - 1);
                  const scaledMult = (a: number, b: number) => (a * b + (1 << 14)) >> 15;
                  const lerpX = (left: number, right: number) => {
                    const width = (right - left) << 7;
                    const middle = ((right + left) << 7) & 0xffff;
                    const product = scaledMult(tx, width);
                    return (((middle + (product & 0xffff) + 1) & 0xffff) >>> 1);
                  };
                  const lerpY = (top: number, bottom: number) => {
                    const width = bottom - top;
                    const middle = (bottom + top) & 0xffff;
                    const product = scaledMult(ty, width);
                    return (((middle + (product & 0xffff) + 0x80) & 0xffff) >>> 8);
                  };
                  for (let channel = 0; channel < 3; channel++) {
                    const a = pixels[(topY * sourceBitmap.width + leftX) * 4 + channel]!;
                    const b = pixels[(topY * sourceBitmap.width + rightX) * 4 + channel]!;
                    const c = pixels[(bottomY * sourceBitmap.width + leftX) * 4 + channel]!;
                    const d = pixels[(bottomY * sourceBitmap.width + rightX) * 4 + channel]!;
                    output[at + channel] = lerpY(lerpX(a, b), lerpX(c, d));
                  }
                  pipelineValues[py * 480 + px] = output[at]!;
                } else {
                  for (let channel = 0; channel < 3; channel++) {
                    let value = f(0);
                    for (const [tapY, sy] of [[y0, f(1 - fy)], [y1, fy]] as const) {
                      for (const [tapX, sx] of [[x0, f(1 - fx)], [x1, fx]] as const) {
                        const color = f(pixels[(tapY * sourceBitmap.width + tapX) * 4 + channel]! * f(1 / 255));
                        const area = f(sx * sy);
                        const product = f(color * area);
                        value = f(value + (quality.endsWith("-separate") ? product : color * area));
                      }
                    }
                    if (channel === 0) pipelineValues[py * 480 + px] = f(value * 255);
                    output[at + channel] = Math.max(0, Math.min(255, Math.round(f(value * 255))));
                  }
                }
                output[at + 3] = 255;
              }
              context.putImageData(new ImageData(output, 480, 800), 0, 0);
            } else if (quality === "low-staged-rotation") {
              const scaledCanvas = new OffscreenCanvas(viewWidth, viewHeight);
              const scaledContext = scaledCanvas.getContext("2d", { willReadFrequently: true });
              if (!scaledContext) throw new Error("Unrotated Android row sampling canvas is unavailable.");
              scaledContext.fillStyle = "white"; scaledContext.fillRect(0, 0, viewWidth, viewHeight);
              scaledContext.imageSmoothingEnabled = true; scaledContext.imageSmoothingQuality = "low";
              scaledContext.drawImage(sourceBitmap, left, top, right - left, bottom - top, x, y, drawWidth, drawHeight);
              const scaled = scaledContext.getImageData(0, 0, viewWidth, viewHeight).data;
              const rotated = new Uint8ClampedArray(480 * 800 * 4);
              for (let sy = 0; sy < viewHeight; sy++) for (let sx = 0; sx < viewWidth; sx++) {
                const sourceOffset = (sy * viewWidth + sx) * 4;
                const targetOffset = (sx * 480 + (479 - sy)) * 4;
                rotated.set(scaled.subarray(sourceOffset, sourceOffset + 4), targetOffset);
              }
              context.putImageData(new ImageData(rotated, 480, 800), 0, 0);
            } else {
              context.fillStyle = "white"; context.fillRect(0, 0, 480, 800);
              context.imageSmoothingEnabled = true;
              context.imageSmoothingQuality = quality === "medium" || quality === "high" ? quality : "low";
              context.save(); context.translate(480, 0); context.rotate(Math.PI / 2);
              context.drawImage(sourceBitmap, left, top, right - left, bottom - top, x, y, drawWidth, drawHeight);
              context.restore();
            }
            const actual = context.getImageData(0, 0, 480, 800).data;
            let differingChannels = 0, differingPixels = 0, maxChannelDelta = 0, grayscalePixels = 0;
            const grayscaleSamples: Array<{ x: number; y: number; actual: number[]; android: number[]; delta: number; pipelineValue?: number }> = [];
            for (let pixel = 0; pixel < 480 * 800; pixel++) {
              let pixelDiffers = false;
              for (let channel = 0; channel < 4; channel++) {
                const delta = Math.abs(actual[pixel * 4 + channel]! - expected[pixel * 4 + channel]!);
                if (delta) { differingChannels++; pixelDiffers = true; maxChannelDelta = Math.max(maxChannelDelta, delta); }
              }
              if (pixelDiffers) differingPixels++;
              const offset = pixel * 4;
              const a = Math.trunc((actual[offset]! * 299 + actual[offset + 1]! * 587 + actual[offset + 2]! * 114) / 1000);
              const e = Math.trunc((expected[offset]! * 299 + expected[offset + 1]! * 587 + expected[offset + 2]! * 114) / 1000);
              if (a !== e) {
                grayscalePixels++;
                if (grayscaleSamples.length < 32) {
                  grayscaleSamples.push({ x: pixel % 480, y: Math.trunc(pixel / 480),
                    actual: Array.from(actual.subarray(offset, offset + 4)),
                    android: Array.from(expected.subarray(offset, offset + 4)), delta: a - e,
                    ...(pipelineValues ? { pipelineValue: pipelineValues[pixel] } : {}) });
                }
              }
            }
            output.push({ region: frame.region, quality, differingChannels, differingPixels, grayscalePixels, maxChannelDelta, grayscaleSamples });
          }
        } finally { expectedBitmap.close(); }
      }
      return output;
    } finally { sourceBitmap.close(); }
  }, { sourceBase64: source.toString("base64"), frames });
  const summaries = result.map(({ region, quality, differingChannels, differingPixels, grayscalePixels, maxChannelDelta }) =>
    ({ region, quality, differingChannels, differingPixels, grayscalePixels, maxChannelDelta }));
  const lowQualitySamples = result.filter(({ quality }) => quality === "low")
    .map(({ region, grayscaleSamples }) => ({ region, samples: grayscaleSamples.slice(0, 8) }));
  const rasterPipelineSamples = result.filter(({ quality }) => quality === "skia-api35-rasterpipeline")
    .map(({ region, grayscaleSamples }) => ({ region, samples: grayscaleSamples.slice(0, 16) }));
  console.info(`Android oversized-row sampling matrix (${browserName}): ${JSON.stringify(summaries)}`);
  console.info(`Android oversized-row low-quality sample points (${browserName}): ${JSON.stringify(lowQualitySamples)}`);
  console.info(`Android API 35 RasterPipeline sample points (${browserName}): ${JSON.stringify(rasterPipelineSamples)}`);
  await testInfo.attach("android-oversized-row-render-comparison.json", { body: Buffer.from(JSON.stringify(result, null, 2)), contentType: "application/json" });
  expect(result).toHaveLength(golden.outputPages.length * 7);
  if (browserName === "chromium") {
    const low = result.filter((frame) => frame.quality === "low");
    expect(low.map((frame) => frame.differingChannels)).toEqual([0, 0, 0]);
  }
});

test("alternate quantizers and page writers match Android from exact X4 Pro Canvas gray pixels", async ({ page }) => {
  await page.goto("/");
  const frame = readFileSync(new URL("../tests/fixtures/hub-android-rendered-line-art-x4-v1.png", import.meta.url)).toString("base64");
  for (const algorithm of ["ATKINSON", "BAYER_8X8", "THRESHOLD"] as const) {
    for (const depth of [1, 2] as const) {
      const expected = readFileSync(new URL(
        `../tests/fixtures/hub-android-page-levels-line-art-x4${depth === 1 ? "-depth1" : ""}-${algorithm.toLowerCase()}-v1.bin`,
        import.meta.url,
      )).toString("base64");
      const format = depth === 1 ? "XTC" : "XTCH";
      const expectedPage = readFileSync(new URL(
        `../tests/fixtures/hub-android-xtc-page-line-art-x4-${format.toLowerCase()}-${algorithm.toLowerCase()}-v1.bin`,
        import.meta.url,
      )).toString("base64");
      const comparison = await page.evaluate(async ({ frameBase64, expectedBase64, expectedPageBase64, algorithm, depth, format }) => {
        const load = new Function("path", "return import(path)") as (path: string) => Promise<typeof import("../src/tools/xtc")>;
        const { quantizeGray, encodeXtcPage } = await load("/src/tools/xtc.ts");
        const decode = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([decode(frameBase64)], { type: "image/png" }));
        try {
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Android gray reference canvas unavailable.");
          context.drawImage(bitmap, 0, 0);
          const rgba = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
          const gray = new Uint8Array(bitmap.width * bitmap.height);
          for (let i = 0; i < gray.length; i++) {
            const p = i * 4;
            gray[i] = Math.trunc((rgba[p]! * 299 + rgba[p + 1]! * 587 + rgba[p + 2]! * 114) / 1000);
          }
          const actual = quantizeGray(bitmap.width, bitmap.height, gray, depth, algorithm, algorithm !== "THRESHOLD").levels;
          const expectedLevels = decode(expectedBase64);
          let mismatches = 0;
          for (let i = 0; i < actual.length; i++) if (actual[i] !== expectedLevels[i]) mismatches++;
          const encoded = encodeXtcPage({ width: bitmap.width, height: bitmap.height, levels: actual }, format as "XTC" | "XTCH");
          const expectedBytes = decode(expectedPageBase64);
          let byteMismatches = 0;
          for (let i = 0; i < encoded.length; i++) if (encoded[i] !== expectedBytes[i]) byteMismatches++;
          return { levelMismatches: mismatches, byteMismatches };
        } finally { bitmap.close(); }
      }, { frameBase64: frame, expectedBase64: expected, expectedPageBase64: expectedPage, algorithm, depth, format });
      expect(comparison.levelMismatches, `${algorithm} depth ${depth} level differences`).toBe(0);
      expect(comparison.byteMismatches, `${algorithm} depth ${depth} encoded byte differences`).toBe(0);
    }
  }
});

test("worker compression modes preserve the textured Android raster across formats", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  for (const profile of [
    { device: "x4", width: 480, height: 800, levelsFile: "hub-android-page-levels-xtch-x4-v1.bin" },
    { device: "x3", width: 528, height: 792, levelsFile: "hub-android-page-levels-xtch-x3-v1.bin" },
  ]) {
    const androidLevels = readFileSync(new URL("../tests/fixtures/" + profile.levelsFile, import.meta.url));
    for (const compressionMode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
      const formats = compressionMode === "HIGH" ? ["CBZ", "EPUB2", "EPUB3"] as const : ["CBZ"] as const;
      for (const format of formats) {
        const result = await runWorkerCompressionPage(page, {
          source, device: profile.device, format, title: "Synthetic textured raster parity",
          dither: true, renderAlgorithm: "LEGACY", compressionMode,
        });
        expect(result.details).toMatchObject({ format, pageCount: 1, width: profile.width, height: profile.height });
        const quality = await measureAndroidCompressionQuality(page, result.page, androidLevels, result.imageType, compressionMode);
        expect(quality.width).toBe(profile.width);
        expect(quality.height).toBe(profile.height);
        expect(quality.quality.alphaMatches).toBe(true);
        expect(quality.accepted, `Android compression gate (${profile.device}, ${compressionMode}): ${JSON.stringify(quality)}`).toBe(true);
        if (compressionMode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
      }
    }
  }
});

test("X4 Pro, X4 Classic and Picco worker profiles follow Hub dimensions and formats", async ({ page }) => {
  // This is the complete three-device × four-mode writer matrix; the
  // source-derived software sampler makes these full-page exports CPU-bound.
  test.setTimeout(120_000);
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  const profiles = [
    { device: "x4pro", width: 480, height: 800, levels: "hub-android-page-levels-x4-pro-v1.bin", formats: ["CBZ", "EPUB2", "EPUB3"] as const },
    { device: "x4classic", width: 480, height: 800, levels: "hub-android-page-levels-x4-classic-v1.bin", formats: ["EPUB2", "EPUB3"] as const },
    { device: "picco", width: 480, height: 800, levels: "hub-android-page-levels-picco-v1.bin", formats: ["EPUB2", "EPUB3"] as const },
  ];
  for (const profile of profiles) {
    const androidLevels = readFileSync(new URL("../tests/fixtures/" + profile.levels, import.meta.url));
    for (const compressionMode of ["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const) {
      for (const format of profile.formats) {
        const result = await runWorkerCompressionPage(page, {
          source, device: profile.device, format, title: `Synthetic ${profile.device} profile parity`,
          dither: true, renderAlgorithm: "LEGACY", compressionMode,
        });
        expect(result.details).toMatchObject({ format, pageCount: 1, width: profile.width, height: profile.height });
        const quality = await measureAndroidCompressionQuality(page, result.page, androidLevels, result.imageType, compressionMode);
        expect(quality.width).toBe(profile.width);
        expect(quality.height).toBe(profile.height);
        expect(quality.quality.alphaMatches).toBe(true);
        expect(quality.accepted, `Android compression gate (${profile.device}, ${compressionMode}): ${JSON.stringify(quality)}`).toBe(true);
        if (compressionMode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
      }
    }
  }
});

test("Hub X3 and 480x800 profiles preserve landscape rendering settings", async ({ page }) => {
  await page.goto("/");
  const source = readFileSync(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url));
  for (const profile of [
    { device: "x3", format: "CBZ", width: 528, height: 792, golden: "hub-android-page-levels-line-art-528x792-landscape-v1.bin" },
    { device: "x4pro", format: "CBZ", width: 480, height: 800, golden: "hub-android-page-levels-line-art-480x800-landscape-v1.bin" },
    { device: "x4classic", format: "EPUB3", width: 480, height: 800, golden: "hub-android-page-levels-line-art-480x800-landscape-v1.bin" },
    { device: "picco", format: "EPUB3", width: 480, height: 800, golden: "hub-android-page-levels-line-art-480x800-landscape-v1.bin" },
  ] as const) {
    const androidLevels = readFileSync(new URL(`../tests/fixtures/${profile.golden}`, import.meta.url));
    for (const compressionMode of ["ORIGINAL", "HIGH"] as const) {
      const result = await runWorkerCompressionPage(page, {
        source, device: profile.device, format: profile.format, title: `Synthetic landscape ${profile.device}`,
        dither: true, renderAlgorithm: "LEGACY", compressionMode, manga: { orientation: "LANDSCAPE" },
      });
      expect(result.details).toMatchObject({ format: profile.format, pageCount: 1, width: profile.width, height: profile.height });
      const quality = await measureAndroidCompressionQuality(page, result.page, androidLevels, result.imageType, compressionMode);
      expect(quality.quality.alphaMatches).toBe(true);
      expect(quality.accepted, `Android compression gate (${profile.device}, ${profile.format}, ${compressionMode}): ${JSON.stringify(quality)}`).toBe(true);
      if (compressionMode === "ORIGINAL") expect(quality.quality.exact).toBe(true);
    }
  }
});
