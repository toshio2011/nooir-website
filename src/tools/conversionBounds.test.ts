import { describe, expect, it } from "vitest";
import { deflateSync, zipSync } from "fflate";
import {
  assertInputSize, assertOutputBounds, assertZipBounds,
  MAX_ARCHIVE_ENTRIES, MAX_EXPANDED_BYTES, MAX_INPUT_BYTES,
} from "./conversionBounds";

function declaredZip(entryCount: number, expandedSize = 1): Uint8Array {
  const names = Array.from({ length: entryCount }, (_, index) => new TextEncoder().encode(`entry-${index}.bin`));
  const localSize = names.reduce((total, name) => total + 30 + name.length, 0);
  const directorySize = names.reduce((total, name) => total + 46 + name.length, 0);
  const endOffset = localSize + directorySize;
  const bytes = new Uint8Array(endOffset + 22);
  const view = new DataView(bytes.buffer);
  let localOffset = 0;
  let directoryOffset = localSize;
  for (let index = 0; index < entryCount; index++) {
    const name = names[index]!;
    view.setUint32(localOffset, 0x04034b50, true);
    view.setUint16(localOffset + 4, 20, true);
    view.setUint16(localOffset + 8, 8, true);
    view.setUint32(localOffset + 22, expandedSize, true);
    view.setUint16(localOffset + 26, name.length, true);
    bytes.set(name, localOffset + 30);

    view.setUint32(directoryOffset, 0x02014b50, true);
    view.setUint16(directoryOffset + 4, 20, true);
    view.setUint16(directoryOffset + 6, 20, true);
    view.setUint16(directoryOffset + 10, 8, true);
    view.setUint32(directoryOffset + 24, expandedSize, true);
    view.setUint16(directoryOffset + 28, name.length, true);
    view.setUint32(directoryOffset + 42, localOffset, true);
    bytes.set(name, directoryOffset + 46);
    localOffset += 30 + name.length;
    directoryOffset += 46 + name.length;
  }
  view.setUint32(endOffset, 0x06054b50, true);
  view.setUint16(endOffset + 8, entryCount, true);
  view.setUint16(endOffset + 10, entryCount, true);
  view.setUint32(endOffset + 12, directorySize, true);
  view.setUint32(endOffset + 16, localSize, true);
  return bytes;
}

function descriptorZip(): Uint8Array {
  const name = new TextEncoder().encode("empty.bin");
  const compressed = deflateSync(new Uint8Array());
  const localLength = 30 + name.length + compressed.length + 16;
  const centralLength = 46 + name.length;
  const bytes = new Uint8Array(localLength + centralLength + 22);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 0x08, true);
  view.setUint16(8, 8, true);
  view.setUint16(26, name.length, true);
  bytes.set(name, 30);
  const payloadOffset = 30 + name.length;
  bytes.set(compressed, payloadOffset);
  const descriptorOffset = payloadOffset + compressed.length;
  view.setUint32(descriptorOffset, 0x08074b50, true);
  view.setUint32(descriptorOffset + 8, compressed.length, true);

  const central = localLength;
  view.setUint32(central, 0x02014b50, true);
  view.setUint16(central + 4, 20, true);
  view.setUint16(central + 6, 20, true);
  view.setUint16(central + 8, 0x08, true);
  view.setUint16(central + 10, 8, true);
  view.setUint32(central + 20, compressed.length, true);
  view.setUint16(central + 28, name.length, true);
  bytes.set(name, central + 46);

  const eocd = localLength + centralLength;
  view.setUint32(eocd, 0x06054b50, true);
  view.setUint16(eocd + 8, 1, true);
  view.setUint16(eocd + 10, 1, true);
  view.setUint32(eocd + 12, centralLength, true);
  view.setUint32(eocd + 16, localLength, true);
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

  it("accepts generated archives with a prepended stub and ignores EOCD-shaped bytes in a comment", () => {
    const ordinary = declaredZip(1);
    const prefixed = new Uint8Array(ordinary.length + 7);
    prefixed.set(ordinary, 7);
    expect(() => assertZipBounds(prefixed)).not.toThrow();

    const eocd = ordinary.length - 22;
    const withComment = new Uint8Array(ordinary.length + 22);
    withComment.set(ordinary);
    new DataView(withComment.buffer).setUint16(eocd + 20, 22, true);
    new DataView(withComment.buffer).setUint32(ordinary.length, 0x06054b50, true);
    expect(() => assertZipBounds(withComment)).not.toThrow();

    const real = zipSync({ "page.bin": new Uint8Array([1, 2, 3]) });
    expect(() => assertZipBounds(real)).not.toThrow();
  });

  it("rejects directory/local-header disagreement, duplicate names and data outside the archive", () => {
    const wrongLocalName = declaredZip(1);
    wrongLocalName[30] ^= 0x01;
    expect(() => assertZipBounds(wrongLocalName)).toThrow(/local header disagrees/);

    const duplicate = declaredZip(2);
    const directoryStart = new DataView(duplicate.buffer).getUint32(duplicate.length - 6, true);
    const nameLength = new DataView(duplicate.buffer).getUint16(directoryStart + 28, true);
    duplicate.set(duplicate.subarray(directoryStart + 46, directoryStart + 46 + nameLength), directoryStart + 46 + nameLength + 46);
    expect(() => assertZipBounds(duplicate)).toThrow(/duplicate member names/);

    const outOfRange = declaredZip(1);
    const directory = new DataView(outOfRange.buffer).getUint32(outOfRange.length - 6, true);
    new DataView(outOfRange.buffer).setUint32(18, 0x00ffffff, true);
    new DataView(outOfRange.buffer).setUint32(directory + 20, 0x00ffffff, true);
    expect(() => assertZipBounds(outOfRange)).toThrow(/exceeds the data bounds/);
  });

  it("rejects split-disk declarations and malformed directory lengths", () => {
    const splitDisk = declaredZip(1);
    new DataView(splitDisk.buffer).setUint16(splitDisk.length - 18, 1, true);
    expect(() => assertZipBounds(splitDisk)).toThrow(/Multi-disk/);

    const badDirectory = declaredZip(1);
    const end = badDirectory.length - 22;
    const view = new DataView(badDirectory.buffer);
    view.setUint32(end + 12, view.getUint32(end + 12, true) + 1, true);
    expect(() => assertZipBounds(badDirectory)).toThrow(/central directory is missing/);
  });

  it("validates local data descriptors used by streaming ZIP writers", () => {
    const archive = descriptorZip();
    expect(() => assertZipBounds(archive)).not.toThrow();
    const corrupted = archive.slice();
    const descriptorOffset = 30 + new TextEncoder().encode("empty.bin").length + deflateSync(new Uint8Array()).length;
    new DataView(corrupted.buffer).setUint32(descriptorOffset + 4, 1, true);
    expect(() => assertZipBounds(corrupted)).toThrow(/data descriptor is incomplete or inconsistent/);
  });
});
