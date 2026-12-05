import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { zipSync } from "fflate";
import { deflateRaw } from "pako";
import { writeHubZip } from "./hubZipWriter";
import {
  chooseSmartCompression, compareSmartCompressionRows, rawDeflatePayloadSize,
  type SmartCompressionCandidate, type SmartCompressionMode, type SmartCompressionQuality,
} from "./smartCompression";

type Golden = {
  hubCommit: string;
  cases: Array<{ name: string; exact: boolean; psnr: number | "Infinity"; darkRecall: number; worstTileMse: number; alphaMatches: boolean }>;
  payloads: Array<{ name: string; byteLength: number; rawDeflateBytes: number; levels: Array<{ level: number; javaRawDeflateBytes: number; javaRawDeflateSha256: string; fflateRawDeflateBytes: number }> }>;
  choices: Array<{ name: string; mode: "ORIGINAL" | "HIGH" | "BALANCED" | "SMALL"; selected: string }>;
};
type AndroidCandidateGolden = {
  name: string;
  imageType: "PNG" | "JPEG";
  sha256: string;
  byteLength: number;
  quality: Omit<SmartCompressionQuality, "psnr"> & { psnr: number | "Infinity" };
  levels: Array<{ level: number; javaRawDeflateBytes: number; javaRawDeflateSha256: string; fflateRawDeflateBytes: number }>;
};
type AndroidGolden = {
  hubCommit: string;
  androidApi: number;
  width: number;
  height: number;
  candidates: AndroidCandidateGolden[];
  choices: Array<{ mode: SmartCompressionMode; selected: string; imageType: "PNG" | "JPEG"; sha256: string }>;
};
const golden = JSON.parse(readFileSync(new URL("../../tests/fixtures/hub-smart-compression-golden-v1.json", import.meta.url), "utf8")) as Golden;
const androidGolden = JSON.parse(readFileSync(new URL("../../tests/fixtures/hub-smart-compression-android-v1/hub-android-candidates-v1.json", import.meta.url), "utf8")) as AndroidGolden;
const alphaAndroidGolden = JSON.parse(readFileSync(new URL("../../tests/fixtures/hub-smart-compression-alpha-v1/hub-android-candidates-v1.json", import.meta.url), "utf8")) as AndroidGolden;
const lineArtAndroidGolden = JSON.parse(readFileSync(new URL("../../tests/fixtures/hub-smart-compression-line-art-v1/hub-android-candidates-v1.json", import.meta.url), "utf8")) as AndroidGolden;
const WIDTH = 257;
const HEIGHT = 129;

function pixelsFor(kind: "source" | "tiny" | "dark-loss" | "alpha" | "right-tile"): Uint32Array {
  const pixels = new Uint32Array(WIDTH * HEIGHT);
  for (let index = 0; index < pixels.length; index += 1) {
    const x = index % WIDTH;
    const y = Math.floor(index / WIDTH);
    const lum = x < 128 ? 35 + y % 7 : 224 - y % 9;
    const alpha = (x + y) % 37 === 0 ? 128 : 255;
    const source = (((alpha << 24) | (lum << 16) | (Math.min(255, lum + 2) << 8) | Math.max(0, lum - 2)) >>> 0);
    pixels[index] = kind === "tiny" && index % 113 === 0 ? source ^ 0x00000100
      : kind === "dark-loss" && x < 128 ? ((source & 0xff000000) | 0x00808080) >>> 0
        : kind === "alpha" && index % 89 === 0 ? source ^ 0x01000000
          : kind === "right-tile" && x >= 128 && y < 128 ? ((source & 0xff000000) | 0x003f3f3f) >>> 0
            : source;
  }
  return pixels;
}

function reader(pixels: Uint32Array) {
  return (y: number, row: Uint32Array) => row.set(pixels.subarray(y * WIDTH, (y + 1) * WIDTH));
}

function bytes(length: number, valueAt: (index: number) => number): Uint8Array {
  return Uint8Array.from({ length }, (_, index) => valueAt(index) & 255);
}

function candidate(value: string, data: Uint8Array, quality: SmartCompressionQuality, width = WIDTH): SmartCompressionCandidate<string> {
  return { value, bytes: data, width, height: HEIGHT, quality };
}

describe("pinned Hub experimental smart-compression selector parity", () => {
  it("matches Hub Android ARGB quality metrics on shared synthetic rows", () => {
    expect(golden.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
    const original = pixelsFor("source");
    for (const expected of golden.cases) {
      const quality = compareSmartCompressionRows(WIDTH, HEIGHT, reader(original), reader(pixelsFor(expected.name as "source" | "tiny" | "dark-loss" | "alpha" | "right-tile")));
      expect(quality.exact, expected.name).toBe(expected.exact);
      if (expected.psnr === "Infinity") expect(quality.psnr, expected.name).toBe(Number.POSITIVE_INFINITY);
      else expect(quality.psnr, expected.name).toBeCloseTo(expected.psnr, 9);
      expect(quality.darkRecall, expected.name).toBeCloseTo(expected.darkRecall, 10);
      expect(quality.worstTileMse, expected.name).toBeCloseTo(expected.worstTileMse, 8);
      expect(quality.alphaMatches, expected.name).toBe(expected.alphaMatches);
    }
  });

  it("measures the actual ZIP writer payload at levels 1, 6 and 9 against pinned Java sizes", () => {
    const buffers: Record<string, Uint8Array> = {
      source: bytes(128, (index) => (index * 73 + 19) % 251),
      lossless: bytes(16, () => 0x41),
      lossy: bytes(24, () => 0x42),
      smaller: bytes(32, () => 0x43),
      "noisy-lossless": bytes(128, (index) => (index * 37 + 15) % 251),
    };
    for (const expected of golden.payloads) {
      const data = buffers[expected.name]!;
      expect(data.byteLength).toBe(expected.byteLength);
      for (const level of expected.levels) {
        const archive = writeHubZip([{ name: "image.png", bytes: data }], level.level);
        const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
        const eocd = archive.length - 22;
        const central = view.getUint32(eocd + 16, true);
        const actualWriterPayloadSize = view.getUint32(central + 20, true);
        expect(rawDeflatePayloadSize(data, level.level), `${expected.name} level ${level.level}`).toBe(actualWriterPayloadSize);
        const compressed = deflateRaw(data, { level: level.level });
        expect(actualWriterPayloadSize, `${expected.name} level ${level.level} Hub size`).toBe(level.javaRawDeflateBytes);
        expect(createHash("sha256").update(compressed).digest("hex"), `${expected.name} level ${level.level} Hub bytes`).toBe(level.javaRawDeflateSha256);
        const previousFflate = zipSync({ "image.png": [data, { level: level.level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }] });
        const previousView = new DataView(previousFflate.buffer, previousFflate.byteOffset, previousFflate.byteLength);
        const previousCentral = previousView.getUint32(previousFflate.length - 22 + 16, true);
        expect(previousView.getUint32(previousCentral + 20, true), `${expected.name} level ${level.level} prior fflate measurement`).toBe(level.fflateRawDeflateBytes);
      }
      expect(expected.levels.find(({ level }) => level === 6)?.javaRawDeflateBytes).toBe(expected.rawDeflateBytes);
    }
    const lossless = golden.payloads.find((entry) => entry.name === "lossless")!;
    expect(rawDeflatePayloadSize(buffers.lossless!)).toBe(5);
    expect(lossless.rawDeflateBytes).toBe(5);
  });

  it("rejects invalid compression levels", () => {
    const data = new Uint8Array([1, 2, 3]);
    const measure = rawDeflatePayloadSize as unknown as (input: Uint8Array, level: number) => number;
    expect(() => measure(data, -1)).toThrow(/level/);
    expect(() => measure(data, 10)).toThrow(/level/);
    expect(() => measure(data, 1.5)).toThrow(/level/);
  });

  it("matches Android API 35 candidate sizes and Hub mode choices on generated page encodings", () => {
    expect(androidGolden.hubCommit).toBe(golden.hubCommit);
    expect(androidGolden.androidApi).toBe(35);
    const candidates = androidGolden.candidates.map((expected) => {
      const extension = expected.imageType === "PNG" ? "png" : "jpg";
      const data = new Uint8Array(readFileSync(new URL(`../../tests/fixtures/hub-smart-compression-android-v1/${expected.name}.${extension}`, import.meta.url)));
      expect(data.byteLength, expected.name).toBe(expected.byteLength);
      expect(createHash("sha256").update(data).digest("hex"), expected.name).toBe(expected.sha256);
      for (const level of expected.levels) {
        const compressed = deflateRaw(data, { level: level.level });
        expect(rawDeflatePayloadSize(data, level.level), `${expected.name} L${level.level} Hub size`).toBe(level.javaRawDeflateBytes);
        expect(createHash("sha256").update(compressed).digest("hex"), `${expected.name} L${level.level} Hub bytes`).toBe(level.javaRawDeflateSha256);
        const previous = zipSync({ "image.png": [data, { level: level.level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }] });
        const view = new DataView(previous.buffer, previous.byteOffset, previous.byteLength);
        const central = view.getUint32(previous.length - 22 + 16, true);
        expect(view.getUint32(central + 20, true), `${expected.name} L${level.level} prior fflate`).toBe(level.fflateRawDeflateBytes);
      }
      const quality = { ...expected.quality, psnr: expected.quality.psnr === "Infinity" ? Number.POSITIVE_INFINITY : expected.quality.psnr };
      return candidate(expected.name, data, quality, androidGolden.width);
    });
    const original = candidates[0]!;
    for (const expected of androidGolden.choices) {
      const selected = chooseSmartCompression(original, candidates.slice(1), expected.mode);
      expect(selected.value, expected.mode).toBe(expected.selected);
      expect(selected.bytes.byteLength, expected.mode).toBe(androidGolden.candidates.find(({ name }) => name === expected.selected)!.byteLength);
      const selectedGolden = androidGolden.candidates.find(({ name }) => name === expected.selected)!;
      expect(selectedGolden.imageType, expected.mode).toBe(expected.imageType);
      expect(createHash("sha256").update(selected.bytes).digest("hex"), expected.mode).toBe(expected.sha256);
    }
  });

  it("preserves alpha and rejects Android JPEG candidates for transparent artwork", () => {
    expect(alphaAndroidGolden.hubCommit).toBe(golden.hubCommit);
    const candidates = alphaAndroidGolden.candidates.map((expected) => {
      const extension = expected.imageType === "PNG" ? "png" : "jpg";
      const data = new Uint8Array(readFileSync(new URL(`../../tests/fixtures/hub-smart-compression-alpha-v1/${expected.name}.${extension}`, import.meta.url)));
      expect(createHash("sha256").update(data).digest("hex"), expected.name).toBe(expected.sha256);
      if (expected.imageType === "JPEG") expect(expected.quality.alphaMatches, expected.name).toBe(false);
      for (const level of expected.levels) {
        const compressed = deflateRaw(data, { level: level.level });
        expect(rawDeflatePayloadSize(data, level.level), `${expected.name} L${level.level} Hub size`).toBe(level.javaRawDeflateBytes);
        expect(createHash("sha256").update(compressed).digest("hex"), `${expected.name} L${level.level} Hub bytes`).toBe(level.javaRawDeflateSha256);
        const previous = zipSync({ "image.png": [data, { level: level.level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }] });
        const view = new DataView(previous.buffer, previous.byteOffset, previous.byteLength);
        const central = view.getUint32(previous.length - 22 + 16, true);
        expect(view.getUint32(central + 20, true), `${expected.name} L${level.level} prior fflate`).toBe(level.fflateRawDeflateBytes);
      }
      const quality = { ...expected.quality, psnr: expected.quality.psnr === "Infinity" ? Number.POSITIVE_INFINITY : expected.quality.psnr };
      return candidate(expected.name, data, quality, alphaAndroidGolden.width);
    });
    for (const expected of alphaAndroidGolden.choices) {
      const selected = chooseSmartCompression(candidates[0]!, candidates.slice(1), expected.mode);
      expect(selected.value, expected.mode).toBe(expected.selected);
      expect(expected.imageType, expected.mode).toBe("PNG");
    }
  });

  it("matches Hub choices on Android-generated thin-line artwork", () => {
    expect(lineArtAndroidGolden.hubCommit).toBe(golden.hubCommit);
    const candidates = lineArtAndroidGolden.candidates.map((expected) => {
      const extension = expected.imageType === "PNG" ? "png" : "jpg";
      const data = new Uint8Array(readFileSync(new URL(`../../tests/fixtures/hub-smart-compression-line-art-v1/${expected.name}.${extension}`, import.meta.url)));
      expect(createHash("sha256").update(data).digest("hex"), expected.name).toBe(expected.sha256);
      for (const level of expected.levels) {
        const compressed = deflateRaw(data, { level: level.level });
        expect(rawDeflatePayloadSize(data, level.level), `${expected.name} L${level.level} Hub size`).toBe(level.javaRawDeflateBytes);
        expect(createHash("sha256").update(compressed).digest("hex"), `${expected.name} L${level.level} Hub bytes`).toBe(level.javaRawDeflateSha256);
        const previous = zipSync({ "image.png": [data, { level: level.level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 }] });
        const view = new DataView(previous.buffer, previous.byteOffset, previous.byteLength);
        const central = view.getUint32(previous.length - 22 + 16, true);
        expect(view.getUint32(central + 20, true), `${expected.name} L${level.level} prior fflate`).toBe(level.fflateRawDeflateBytes);
      }
      const quality = { ...expected.quality, psnr: expected.quality.psnr === "Infinity" ? Number.POSITIVE_INFINITY : expected.quality.psnr };
      return candidate(expected.name, data, quality, lineArtAndroidGolden.width);
    });
    for (const expected of lineArtAndroidGolden.choices) {
      const selected = chooseSmartCompression(candidates[0]!, candidates.slice(1), expected.mode);
      expect(selected.value, expected.mode).toBe(expected.selected);
      expect(selected.bytes.byteLength).toBe(lineArtAndroidGolden.candidates.find(({ name }) => name === expected.selected)!.byteLength);
    }
  });

  it("matches Hub quality gates, stable size order and lossless fallback choices", () => {
    const sourceBytes = bytes(128, (index) => (index * 73 + 19) % 251);
    const originalQuality: SmartCompressionQuality = { exact: true, psnr: Number.POSITIVE_INFINITY, darkRecall: 1, worstTileMse: 0, alphaMatches: true };
    const lossyQuality: SmartCompressionQuality = { exact: false, psnr: 42, darkRecall: .999, worstTileMse: 100, alphaMatches: true };
    const original = candidate("original", sourceBytes, originalQuality);
    const lossy = candidate("lossy", bytes(24, () => 0x42), lossyQuality);
    const lossless = candidate("lossless", bytes(16, () => 0x41), originalQuality);
    const smaller = candidate("smaller", bytes(32, () => 0x43), lossyQuality);
    const noisyLossless = candidate("noisy-lossless", bytes(128, (index) => (index * 37 + 15) % 251), originalQuality);
    const choices: Record<string, SmartCompressionCandidate<string>> = {
      "mode-ORIGINAL": chooseSmartCompression(original, [lossy], "ORIGINAL"),
      "mode-HIGH": chooseSmartCompression(original, [lossy], "HIGH"),
      "mode-BALANCED": chooseSmartCompression(original, [lossy], "BALANCED"),
      "mode-SMALL": chooseSmartCompression(original, [lossy], "SMALL"),
      "high-just-below": chooseSmartCompression(original, [candidate("lossy", lossy.bytes, { ...lossyQuality, psnr: 41.999 })], "HIGH"),
      "balanced-dark-below": chooseSmartCompression(original, [candidate("lossy", lossy.bytes, { ...lossyQuality, darkRecall: .9949 })], "BALANCED"),
      "small-tile-above": chooseSmartCompression(original, [candidate("lossy", lossy.bytes, { ...lossyQuality, worstTileMse: 400.001 })], "SMALL"),
      "alpha-loss": chooseSmartCompression(original, [candidate("lossy", lossy.bytes, { ...lossyQuality, alphaMatches: false })], "SMALL"),
      "lossless-within-three-percent": chooseSmartCompression(original, [lossy, lossless], "SMALL"),
      "smaller-lossy": chooseSmartCompression(original, [noisyLossless, smaller], "SMALL"),
      "wrong-dimensions": chooseSmartCompression(original, [candidate("lossy", lossy.bytes, lossyQuality, WIDTH - 1)], "SMALL"),
    };
    for (const expected of golden.choices) expect(choices[expected.name]!.value, expected.name).toBe(expected.selected);
  });

  it("keeps Original mode from evaluating codecs and rejects invalid dimensions", () => {
    const quality: SmartCompressionQuality = { exact: true, psnr: Number.POSITIVE_INFINITY, darkRecall: 1, worstTileMse: 0, alphaMatches: true };
    const original = candidate("original", new Uint8Array([1]), quality);
    function* forbidden(): Generator<SmartCompressionCandidate<string>> { throw new Error("codec must not run"); }
    expect(chooseSmartCompression(original, forbidden(), "ORIGINAL")).toBe(original);
    expect(() => compareSmartCompressionRows(0, 1, () => {}, () => {})).toThrow(/dimensions/);
  });
});
