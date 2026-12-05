import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { createHubNameUuid } from "./hubUuid";
import { writeHubCompatibleEpub, type HubEpubVersion } from "./epubWriter";
import { readImagePagesFromEpub } from "./epubImages";
import type { HubArchiveMetadata, HubCompatibleCbzPage } from "./cbzWriter";

const fixtures = new URL("../../tests/fixtures/", import.meta.url);
const input = new URL("hub-smart-compression-android-v1/", fixtures);
const goldens = new URL("hub-epub-writer-v1/", fixtures);
const browserArchiveSizes: Record<string, number> = {
  "epub3-single": 81734, "epub3-by-chapter": 81403, "epub2-single": 81365,
  "epub2-by-chapter": 81010, "epub2-default-id-single": 81433,
};
const browserArchiveSizeDeltas: Record<string, number> = {
  "epub3-single": -218, "epub3-by-chapter": -201, "epub2-single": -209,
  "epub2-by-chapter": -193, "epub2-default-id-single": -206,
};
const metadata: HubArchiveMetadata = {
  title: "A & B <Test>", author: 'Writer "Two"', artist: "Artist 'A'", description: "A description <&>",
  genres: ["Action", "Fantasy & Sci-Fi"], publisher: "Publisher", language: "ja", series: "Manga Title",
  identifier: "id-123", sourceUrl: "https://example.org/?a=1&b=2", status: "Reading", rights: "© 2026",
};
const pages: HubCompatibleCbzPage[] = [
  { chapter: "Chapter & One", bytes: new Uint8Array(readFileSync(new URL("original.png", input))), width: 257, height: 129, imageType: "PNG", isCover: true },
  { chapter: "Chapter & One", bytes: new Uint8Array(readFileSync(new URL("jpeg-95.jpg", input))), width: 257, height: 129, imageType: "JPEG" },
  { chapter: "Chapter <Two>", bytes: new Uint8Array(readFileSync(new URL("png-lossless.png", input))), width: 257, height: 129, imageType: "PNG" },
];
const cases: Array<{ name: string; version: HubEpubVersion; pagesPerXhtml: number; metadata?: HubArchiveMetadata }> = [
  { name: "epub3-single", version: "EPUB3", pagesPerXhtml: 1 },
  { name: "epub3-by-chapter", version: "EPUB3", pagesPerXhtml: 0 },
  { name: "epub2-single", version: "EPUB2", pagesPerXhtml: 1 },
  { name: "epub2-by-chapter", version: "EPUB2", pagesPerXhtml: 0 },
  { name: "epub2-default-id-single", version: "EPUB2", pagesPerXhtml: 1, metadata: { ...metadata, identifier: "" } },
];

function firstLocalEntry(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nameLength = view.getUint16(26, true), extraLength = view.getUint16(28, true);
  return {
    method: view.getUint16(8, true), extraLength,
    name: new TextDecoder().decode(bytes.subarray(30, 30 + nameLength)),
    body: bytes.subarray(30 + nameLength + extraLength, 30 + nameLength + extraLength + view.getUint32(18, true)),
  };
}

describe("pinned MihonNooir EPUB 2/3 writer parity", () => {
  for (const item of cases) {
    it(`matches Hub ${item.name} member order and contents`, () => {
      const bytes = writeHubCompatibleEpub(pages, item.metadata ?? metadata, item.version, item.pagesPerXhtml);
      const upstreamArchiveSize = Number(readFileSync(new URL("archive-size.txt", new URL(`${item.name}/`, goldens)), "utf8"));
      expect(bytes.byteLength).toBe(browserArchiveSizes[item.name]);
      expect(bytes.byteLength - upstreamArchiveSize).toBe(browserArchiveSizeDeltas[item.name]);
      const first = firstLocalEntry(bytes);
      expect(first).toMatchObject({ name: "mimetype", method: 0, extraLength: 0 });
      expect(new TextDecoder().decode(first.body)).toBe("application/epub+zip");
      const archive = unzipSync(bytes);
      const importedPages = readImagePagesFromEpub(archive);
      expect(importedPages.map(([path]) => path)).toEqual(pages.map((_page, index) => `OEBPS/images/p${String(index + 1).padStart(5, "0")}.${pages[index]!.imageType === "JPEG" ? "jpg" : "png"}`));
      expect(importedPages.map(([, content]) => createHash("sha256").update(content).digest("hex")))
        .toEqual(pages.map((page) => createHash("sha256").update(page.bytes).digest("hex")));
      const golden = new URL(`${item.name}/`, goldens);
      const order = readFileSync(new URL("entry-order.txt", golden), "utf8").trimEnd().split("\n");
      const digests = readFileSync(new URL("entry-digests.tsv", golden), "utf8").trimEnd().split("\n");
      expect(Object.keys(archive)).toEqual(order);
      for (const line of digests) {
        const [path, size, digest] = line.split("\t");
        const member = archive[path!]!;
        expect(member.byteLength, path).toBe(Number(size));
        expect(createHash("sha256").update(member).digest("hex"), path).toBe(digest);
      }
      const opf = new TextDecoder().decode(archive["OEBPS/package.opf"]);
      expect(opf).toContain(`<package xmlns="http://www.idpf.org/2007/opf" version="${item.version === "EPUB2" ? "2.0" : "3.0"}"`);
      if (item.version === "EPUB2") {
        expect(archive["OEBPS/toc.ncx"]).toBeTruthy();
        expect(archive["OEBPS/nav.xhtml"]).toBeUndefined();
      } else {
        expect(archive["OEBPS/nav.xhtml"]).toBeTruthy();
        expect(archive["OEBPS/toc.ncx"]).toBeUndefined();
      }
      const pageDocuments = Object.keys(archive).filter((path) => path.startsWith("OEBPS/text/") && path.endsWith(".xhtml"));
      expect(pageDocuments.length).toBe(item.pagesPerXhtml === 1 ? 3 : 2);
      for (const document of pageDocuments) {
        const xhtml = new TextDecoder().decode(archive[document]);
        if (item.version === "EPUB3" && item.pagesPerXhtml === 1) expect(xhtml).toContain('<meta name="viewport"');
        for (const [, reference] of xhtml.matchAll(/(?:src|href)="(\.\.\/images\/[^\"]+)"/g)) {
          const imagePath = `OEBPS/${reference!.replace("../", "")}`;
          expect(archive[imagePath], `${document} → ${imagePath}`).toBeTruthy();
        }
      }
    });
  }

  it("matches Java UUID.nameUUIDFromBytes for Hub's EPUB 2 default identifier", () => {
    const identifier = createHubNameUuid('manganooir:Manga Title:A & B <Test>:Writer "Two"');
    expect(identifier).toBe("5db1e579-fef6-3251-bcc8-1089666bc5f5");
    const noIdentifier = { ...metadata, identifier: "" };
    const archive = unzipSync(writeHubCompatibleEpub(pages, noIdentifier, "EPUB2"));
    expect(new TextDecoder().decode(archive["OEBPS/package.opf"]))
      .toContain(`<dc:identifier id="bookid">urn:uuid:${identifier}</dc:identifier>`);
  });

  it("rejects empty books, invalid JPEGs, invalid grouping, excess pages and oversized EPUB 2 metadata", () => {
    expect(() => writeHubCompatibleEpub([], metadata, "EPUB3")).toThrow(/At least one/);
    expect(() => writeHubCompatibleEpub([
      { chapter: "Broken", bytes: new Uint8Array([1, 2, 3]), width: 1, height: 1, imageType: "JPEG" },
    ], metadata, "EPUB2")).toThrow(/JPEG page signature/);
    expect(() => writeHubCompatibleEpub(pages, metadata, "EPUB3", -1)).toThrow(/between 0 and 999/);
    expect(() => writeHubCompatibleEpub(Array.from({ length: 65_535 }, () => pages[0]!), metadata, "EPUB3"))
      .toThrow(/page count exceeds 65535/);
    expect(() => writeHubCompatibleEpub(pages.slice(0, 1), { ...metadata, genres: ["x".repeat(512 * 1024)] }, "EPUB2"))
      .toThrow(/OPF exceeds 512 KiB/);
  });
});
