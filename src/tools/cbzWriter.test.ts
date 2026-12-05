import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { writeHubCompatibleCbz, type HubArchiveMetadata } from "./cbzWriter";
import { expectHubDeflatePayloads } from "../../tests/helpers/zipArchive";

const fixtures = new URL("../../tests/fixtures/", import.meta.url);
const input = new URL("hub-smart-compression-android-v1/", fixtures);
const golden = new URL("hub-cbz-writer-v1/", fixtures);
const metadata: HubArchiveMetadata = {
  title: "A & B <Test>", author: 'Writer "Two"', artist: "Artist 'A'", description: "A description <&>",
  genres: ["Action", "Fantasy & Sci-Fi"], publisher: "Publisher", language: "ja", series: "Manga Title",
  identifier: "id-123", sourceUrl: "https://example.org/?a=1&b=2", status: "Reading", rights: "© 2026",
};

describe("pinned MihonNooir CBZ writer parity", () => {
  it("matches Hub member order, member hashes, ComicInfo and Nooir metadata", () => {
    const png = new Uint8Array(readFileSync(new URL("original.png", input)));
    const jpg = new Uint8Array(readFileSync(new URL("jpeg-95.jpg", input)));
    const output = writeHubCompatibleCbz([
      { chapter: "Chapter & One", bytes: png, width: 257, height: 129, imageType: "PNG", isCover: true },
      { chapter: "Chapter <Two>", bytes: jpg, width: 257, height: 129, imageType: "JPEG" },
    ], metadata);
    const upstreamArchiveSize = Number(readFileSync(new URL("archive-size.txt", golden), "utf8"));
    expect(output.byteLength).toBe(upstreamArchiveSize);
    expectHubDeflatePayloads(output, new URL("entry-deflate-sha256.tsv", golden));
    const entries = unzipSync(output);
    const order = readFileSync(new URL("entry-order.txt", golden), "utf8").trimEnd().split("\n");
    const digests = readFileSync(new URL("entry-digests.tsv", golden), "utf8").trimEnd().split("\n");
    expect(Object.keys(entries)).toEqual(order);
    for (const line of digests) {
      const [name, size, digest] = line.split("\t");
      const bytes = entries[name!]!;
      expect(bytes.byteLength, name).toBe(Number(size));
      expect(createHash("sha256").update(bytes).digest("hex"), name).toBe(digest);
    }
    expect(entries["ComicInfo.xml"]).toEqual(new Uint8Array(readFileSync(new URL("ComicInfo.xml", golden))));
    expect(entries["nooir-metadata.json"]).toEqual(new Uint8Array(readFileSync(new URL("nooir-metadata.json", golden))));
    for (let offset = 0; offset < output.byteLength;) {
      const view = new DataView(output.buffer, output.byteOffset + offset, output.byteLength - offset);
      const signature = view.getUint32(0, true);
      if (signature === 0x02014b50 || signature === 0x06054b50) break;
      expect(signature).toBe(0x04034b50);
      expect(view.getUint16(6, true) & 0x0008).toBe(0x0008);
      expect(view.getUint32(14, true)).toBe(0);
      expect(view.getUint32(18, true)).toBe(0);
      expect(view.getUint32(22, true)).toBe(0);
      const nameLength = view.getUint16(26, true), extraLength = view.getUint16(28, true);
      const compressedLength = view.getUint32(30 + nameLength + extraLength + 8, true);
      offset += 30 + nameLength + extraLength + compressedLength + 16;
    }
  });

  it("rejects an invalid JPEG before producing an archive", () => {
    expect(() => writeHubCompatibleCbz([
      { chapter: "Page", bytes: new Uint8Array([1, 2, 3]), width: 1, height: 1, imageType: "JPEG" },
    ], { title: "Bad input" })).toThrow(/JPEG page signature/);
  });

  it("rejects Hub's 65,535-page limit before packaging", () => {
    const page = { chapter: "Page", bytes: new Uint8Array([1]), width: 1, height: 1, imageType: "PNG" as const };
    expect(() => writeHubCompatibleCbz(Array.from({ length: 65_535 }, () => page), { title: "Too many" }))
      .toThrow(/Too many pages/);
  });
});
