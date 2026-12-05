import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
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
const browserArchiveGoldenPath = new URL("../tests/fixtures/hub-smart-compression-chromium-archives-v1.json", import.meta.url);
const updateBrowserArchiveGolden = process.env.UPDATE_HUB_COMPRESSION_BROWSER_GOLDENS === "true";
const browserArchiveGolden = updateBrowserArchiveGolden ? null : JSON.parse(readFileSync(browserArchiveGoldenPath, "utf8")) as {
  hubCommit: string;
  cases: Array<{ fixture: string; mode: string; format: string; browserBytes: number; androidBytes: number; deltaBytes: number }>;
};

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
    const result = await page.evaluate(async ({ sourceBase64, width, height }) => {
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
      return {
        generatedJpegs,
        candidateImages,
        archives,
        choices: (["ORIGINAL", "HIGH", "BALANCED", "SMALL"] as const).map((mode) => ({ mode, selected: chooseSmartCompression(candidates[0]!, candidates.slice(1), mode).value })),
      };
    }, { sourceBase64: source.bytes, width: group.golden.width, height: group.golden.height });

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
  }
  if (updateBrowserArchiveGolden) {
    writeFileSync(browserArchiveGoldenPath, JSON.stringify({ hubCommit: "b5edb30235bdf7bb431b03434e708ee856158dbb", cases: archiveCases }, null, 2) + "\n");
  } else {
    expect(browserArchiveGolden!.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
    expect(archiveCases).toEqual(browserArchiveGolden!.cases);
  }
});
