import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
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
};

const candidateGroups = ["hub-smart-compression-android-v1", "hub-smart-compression-alpha-v1", "hub-smart-compression-line-art-v1"].map((directory) => {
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
