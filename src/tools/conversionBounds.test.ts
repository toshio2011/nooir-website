import { describe, expect, it } from "vitest";
import {
  assertInputSize, assertOutputBounds, assertZipBounds,
  MAX_ARCHIVE_ENTRIES, MAX_EXPANDED_BYTES, MAX_INPUT_BYTES,
} from "./conversionBounds";

function declaredZip(entryCount: number, expandedSize = 1): Uint8Array {
  const directorySize = entryCount * 46;
  const endOffset = directorySize;
  const bytes = new Uint8Array(directorySize + 22);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < entryCount; index++) {
    const at = index * 46;
    view.setUint32(at, 0x02014b50, true);
    view.setUint32(at + 24, expandedSize, true);
  }
  view.setUint32(endOffset, 0x06054b50, true);
  view.setUint16(endOffset + 8, entryCount, true);
  view.setUint16(endOffset + 10, entryCount, true);
  view.setUint32(endOffset + 12, directorySize, true);
  view.setUint32(endOffset + 16, 0, true);
  return bytes;
}

describe("conversion resource limits", () => {
  it("accepts the input boundary and rejects a larger file without allocating it", () => {
    expect(() => assertInputSize(MAX_INPUT_BYTES)).not.toThrow();
    expect(() => assertInputSize(MAX_INPUT_BYTES + 1)).toThrow(/128 MiB/);
  });

  it("bounds total pixels across pages before rendering", () => {
    expect(() => assertOutputBounds(100, 480, 800)).not.toThrow();
    expect(() => assertOutputBounds(105, 480, 800)).toThrow(/40 megapixel/);
    expect(() => assertOutputBounds(301, 1, 1)).toThrow(/300 output pages/);
  });

  it("rejects malformed ZIPs, expanded-size bombs and excessive entry counts before unzip", () => {
    expect(() => assertZipBounds(new Uint8Array([0x50, 0x4b]))).toThrow(/incomplete/);
    expect(() => assertZipBounds(declaredZip(1, MAX_EXPANDED_BYTES + 1))).toThrow(/256 MiB/);
    expect(() => assertZipBounds(declaredZip(MAX_ARCHIVE_ENTRIES + 1))).toThrow(/too many entries/);
    expect(() => assertZipBounds(declaredZip(1))).not.toThrow();
  });
});
