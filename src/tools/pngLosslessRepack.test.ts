import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Inflate, unzlibSync, zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { repackPngLosslessly } from "./pngLosslessRepack";

type Golden = {
  hubCommit: string;
  sourceSha256: string;
  optimized: boolean;
  changed: boolean;
  outputChunks: string[];
  idatChunks: number;
  scanlineSha256: string;
  copiedNonIdatSha256: string;
  rejects: Record<string, boolean>;
};

const source = new Uint8Array(readFileSync(new URL("../../tests/fixtures/hub-png-repack-source-v1.png", import.meta.url)));
const golden = JSON.parse(readFileSync(new URL("../../tests/fixtures/hub-png-repack-golden-v1.json", import.meta.url), "utf8")) as Golden;
const signature = source.subarray(0, 8);

type PngChunk = { type: string; data: Uint8Array; start: number; end: number };
function parsePng(bytes: Uint8Array): PngChunk[] {
  const chunks: PngChunk[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let position = 8; position < bytes.length;) {
    const length = view.getUint32(position, false);
    const type = String.fromCharCode(...bytes.subarray(position + 4, position + 8));
    const end = position + length + 12;
    chunks.push({ type, data: bytes.subarray(position + 8, end - 4), start: position, end });
    position = end;
  }
  return chunks;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(data.length + 12);
  new DataView(bytes.buffer).setUint32(0, data.length, false);
  for (let index = 0; index < 4; index += 1) bytes[index + 4] = type.charCodeAt(index);
  bytes.set(data, 8);
  new DataView(bytes.buffer).setUint32(bytes.length - 4, crc32(bytes.subarray(4, bytes.length - 4)), false);
  return bytes;
}

function assemble(chunks: Array<{ type: string; data: Uint8Array }>): Uint8Array {
  const encoded = chunks.map(({ type, data }) => chunk(type, data));
  const output = new Uint8Array(signature.length + encoded.reduce((size, item) => size + item.length, 0));
  output.set(signature);
  let cursor = signature.length;
  for (const item of encoded) { output.set(item, cursor); cursor += item.length; }
  return output;
}

function corruptedStream(kind: "bad-deflate" | "bad-adler" | "trailing") {
  const chunks = parsePng(source);
  const compressedParts = chunks.filter(({ type }) => type === "IDAT").map(({ data }) => data);
  const compressed = new Uint8Array(compressedParts.reduce((size, part) => size + part.length, 0) + (kind === "trailing" ? 1 : 0));
  let cursor = 0;
  for (const part of compressedParts) { compressed.set(part, cursor); cursor += part.length; }
  if (kind === "bad-deflate") {
    const index = Math.floor(cursor / 2);
    compressed[index] = compressed[index]! ^ 0x40;
  }
  if (kind === "bad-adler") compressed[cursor - 1] = compressed[cursor - 1]! ^ 0x01;
  if (kind === "trailing") compressed[cursor] = 0x7e;
  const prefix = chunks.slice(0, chunks.findIndex(({ type }) => type === "IDAT")).map(({ type, data }) => ({ type, data }));
  const suffix = chunks.slice(chunks.findIndex(({ type }) => type === "IEND")).map(({ type, data }) => ({ type, data }));
  return assemble([...prefix, { type: "IDAT", data: compressed }, ...suffix]);
}

function byteAlignedScanlineStream() {
  const scanlines = new Uint8Array(23 * 17 * 4 + 17);
  for (let row = 0; row < 17; row += 1) {
    const start = row * 93;
    scanlines[start] = 0;
    for (let index = 1; index < 93; index += 1) scanlines[start + index] = ((start + index) * 112 + 2175) & 255;
  }
  const zlib = zlibSync(scanlines);
  const inflater = new Inflate(() => {});
  inflater.push(zlib.subarray(2, zlib.length - 4), true);
  const state = inflater as unknown as { p: Uint8Array; s: { f?: number; p?: number } };
  if (state.s.f !== 1 || state.s.p !== 0 || state.p.length !== 0) throw new Error("Synthetic stream must end on a byte boundary");
  return { zlib, scanlines };
}

function copiedNonIdat(bytes: Uint8Array): Uint8Array {
  const parts = parsePng(bytes).filter(({ type }) => type !== "IDAT").map(({ start, end }) => bytes.subarray(start, end));
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let cursor = 0;
  for (const part of parts) { result.set(part, cursor); cursor += part.length; }
  return result;
}

function sha256(bytes: Uint8Array): string { return createHash("sha256").update(bytes).digest("hex"); }

describe("pinned Hub lossless PNG repacker parity", () => {
  it("recompresses only IDAT and preserves the exact synthetic scanlines and other chunks", () => {
    expect(golden.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
    expect(sha256(source)).toBe(golden.sourceSha256);
    const output = repackPngLosslessly(source);
    expect(output).not.toBeNull();
    const result = output!;
    const chunks = parsePng(result);
    const idat = chunks.filter(({ type }) => type === "IDAT");
    const zlib = new Uint8Array(idat.reduce((size, part) => size + part.data.length, 0));
    let cursor = 0;
    for (const part of idat) { zlib.set(part.data, cursor); cursor += part.data.length; }

    expect(result).not.toEqual(source);
    expect(chunks.map(({ type }) => type)).toEqual(golden.outputChunks);
    expect(idat).toHaveLength(golden.idatChunks);
    expect(sha256(unzlibSync(zlib))).toBe(golden.scanlineSha256);
    expect(copiedNonIdat(result)).toEqual(copiedNonIdat(source));
    expect(sha256(copiedNonIdat(result))).toBe(golden.copiedNonIdatSha256);
    expect(repackPngLosslessly(result)).toBeNull();
  });

  it("matches Hub rejection for malformed chunks, APNG, bad streams and trailing compressed bytes", () => {
    const mutations: Record<string, Uint8Array> = {
      signature: source.slice(),
      "chunk-crc": source.slice(),
      "bad-zlib": corruptedStream("bad-deflate"),
      "trailing-zlib": corruptedStream("trailing"),
      "non-contiguous-idat": assemble([
        { type: "IHDR", data: parsePng(source)[0]!.data },
        { type: "tEXt", data: parsePng(source)[1]!.data },
        { type: "IDAT", data: parsePng(source).filter(({ type }) => type === "IDAT")[0]!.data },
        { type: "tEXt", data: new TextEncoder().encode("gap\0not-contiguous") },
        { type: "IDAT", data: parsePng(source).filter(({ type }) => type === "IDAT")[1]!.data },
        { type: "IDAT", data: parsePng(source).filter(({ type }) => type === "IDAT")[2]!.data },
        { type: "IEND", data: new Uint8Array() },
      ]),
      apng: assemble([
        { type: "IHDR", data: parsePng(source)[0]!.data },
        { type: "acTL", data: new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1]) },
        ...parsePng(source).slice(1).map(({ type, data }) => ({ type, data })),
      ]),
      "missing-iend": source.slice(0, source.length - 12),
    };
    mutations.signature![0] = 0;
    const corruptCrc = mutations["chunk-crc"]!;
    const textChunk = parsePng(source)[1]!;
    corruptCrc[textChunk.end - 1] = corruptCrc[textChunk.end - 1]! ^ 1;

    for (const [name, malformed] of Object.entries(mutations)) {
      expect(golden.rejects[name], name).toBe(true);
      expect(repackPngLosslessly(malformed), name).toBeNull();
    }
    expect(repackPngLosslessly(corruptedStream("bad-adler"))).toBeNull();
  });

  it("rejects a trailing byte after a byte-aligned DEFLATE end", () => {
    const { zlib } = byteAlignedScanlineStream();
    const originalChunks = parsePng(source);
    const prefix = originalChunks.slice(0, originalChunks.findIndex(({ type }) => type === "IDAT"))
      .map(({ type, data }) => ({ type, data }));
    const suffix = originalChunks.slice(originalChunks.findIndex(({ type }) => type === "IEND"))
      .map(({ type, data }) => ({ type, data }));
    const valid = assemble([...prefix, { type: "IDAT", data: zlib }, ...suffix]);
    const withTrailing = new Uint8Array(zlib.length + 1);
    withTrailing.set(zlib);
    withTrailing[zlib.length] = 0x7e;
    const trailing = assemble([...prefix, { type: "IDAT", data: withTrailing }, ...suffix]);
    expect(repackPngLosslessly(valid)).not.toBeNull();
    expect(golden.rejects["trailing-zlib-byte-aligned"]).toBe(true);
    expect(repackPngLosslessly(trailing)).toBeNull();
  });

  it("rejects files outside Hub's encoded-size bound before parsing", () => {
    expect(repackPngLosslessly(new Uint8Array(32 * 1024 * 1024 + 1))).toBeNull();
  });
});
