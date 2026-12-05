import { describe, expect, it } from "vitest";
import { unzipSync, zipSync } from "fflate";
import { repackArchive } from "./archiveCompression";

const text = (value: string) => new TextEncoder().encode(value);

function firstLocalEntry(data: Uint8Array): { name: string; method: number; data: Uint8Array } {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  expect(view.getUint32(0, true)).toBe(0x04034b50);
  const method = view.getUint16(8, true);
  const nameLength = view.getUint16(26, true), extraLength = view.getUint16(28, true);
  const nameStart = 30, bodyStart = nameStart + nameLength + extraLength;
  const bodyLength = view.getUint32(18, true);
  return {
    name: new TextDecoder().decode(data.subarray(nameStart, nameStart + nameLength)),
    method,
    data: data.subarray(bodyStart, bodyStart + bodyLength),
  };
}

describe("archive compression-only", () => {
  it("repackages text EPUBs with an uncompressed first mimetype and unchanged member bytes", () => {
    const original = {
      mimetype: text("application/epub+zip"),
      "META-INF/container.xml": text("container metadata"),
      "OPS/book.opf": text("package metadata ".repeat(200)),
      "OPS/chapter.xhtml": text("A text-only EPUB chapter. ".repeat(300)),
    };
    const { mimetype, ...members } = original;
    const source = zipSync({ mimetype: [mimetype, { level: 0 }], ...members }, { level: 0 });
    const result = repackArchive(source, unzipSync(source), "text-book.epub", "Text book");
    const first = firstLocalEntry(result.bytes);
    expect(result.name).toBe("Text book_compressed.epub");
    expect(result.mime).toBe("application/epub+zip");
    expect(first.name).toBe("mimetype");
    expect(first.method).toBe(0);
    expect(new TextDecoder().decode(first.data)).toBe("application/epub+zip");
    expect(Object.keys(unzipSync(result.bytes))).toEqual(Object.keys(original));
    for (const [name, bytes] of Object.entries(original)) expect([...unzipSync(result.bytes)[name]!]).toEqual([...bytes]);
    expect(result.bytes.length).toBeLessThan(source.length);
  });

  it("does not increase an already-compressed generic archive", () => {
    const members = { "notes.txt": text("already compressed input"), "art/page.bin": new Uint8Array([1, 2, 3]) };
    const source = zipSync(members, { level: 9 });
    const result = repackArchive(source, unzipSync(source), "source.zip", "source");
    expect(result.details.reusedOriginal).toBe(true);
    expect(result.bytes).toBe(source);
    expect(result.name).toBe("source_compressed.zip");
  });

  it("rejects an EPUB with missing required package members", () => {
    const source = zipSync({ "OPS/book.opf": text("not enough") });
    expect(() => repackArchive(source, unzipSync(source), "broken.epub", "broken"))
      .toThrow(/required application\/epub\+zip mimetype/i);
  });
});
