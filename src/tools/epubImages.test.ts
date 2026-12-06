import { describe, expect, it } from "vitest";
import { unzipSync, zipSync } from "fflate";
import { readImagePackageFromEpub, readImagePageEntriesFromEpub, readImagePagesFromEpub, resolveEpubPath } from "./epubImages";

const text = (value: string) => new TextEncoder().encode(value);
const fixture = (chapterA: string, chapterB = "<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/two.png' alt=''/></body></html>") => zipSync({
  mimetype: [text("application/epub+zip"), { level: 0 }],
  "META-INF/container.xml": text("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
  "OPS/book.opf": text("<package xmlns='http://www.idpf.org/2007/opf'><manifest><item id='one' href='text/one.xhtml' media-type='application/xhtml+xml'/><item id='two' href='text/two.xhtml' media-type='application/xhtml+xml'/><item id='a' href='images/one.png' media-type='image/png'/><item id='b' href='images/two.png' media-type='image/png'/></manifest><spine page-progression-direction='rtl'><itemref idref='two'/><itemref idref='one'/></spine></package>"),
  "OPS/text/one.xhtml": text(chapterA),
  "OPS/text/two.xhtml": text(chapterB),
  "OPS/images/one.png": new Uint8Array([1, 2, 3]),
  "OPS/images/two.png": new Uint8Array([4, 5, 6]),
});

describe("image-led EPUB import", () => {
  it("follows OPF spine order and keeps the Hub local-image candidate behavior", () => {
    const archive = unzipSync(fixture(
      "<html xmlns='http://www.w3.org/1999/xhtml'><body><img srcset='https://remote.example/b.png 3x, ../images/one.png 1x' src='../images/missing.png' alt=''/></body></html>",
    ));
    const pages = readImagePagesFromEpub(archive);
    expect(pages.map(([path]) => path)).toEqual(["OPS/images/two.png", "OPS/images/one.png"]);
    expect(readImagePageEntriesFromEpub(archive).map(({ chapter }) => chapter)).toEqual(["Section 1", "Section 2"]);
  });

  it("matches Hub linear-section numbering and skips non-linear spine entries", () => {
    const archive = unzipSync(fixture(
      "<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt=''/></body></html>",
    ));
    const opf = new TextDecoder().decode(archive["OPS/book.opf"]!);
    archive["OPS/book.opf"] = text(opf.replace("<itemref idref='two'/>", "<itemref idref='two' linear='no'/>") );
    expect(readImagePageEntriesFromEpub(archive).map(({ path, chapter }) => [path, chapter]))
      .toEqual([["OPS/images/one.png", "Section 1"]]);
  });

  it("reads bounded Dublin Core book metadata locally from the OPF", () => {
    const archive = unzipSync(fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt=''/></body></html>"));
    const opf = new TextDecoder().decode(archive["OPS/book.opf"]!);
    archive["OPS/book.opf"] = text(opf.replace("<manifest>", "<metadata xmlns:dc='http://purl.org/dc/elements/1.1/'><dc:title>  A local title </dc:title><dc:creator>Writer</dc:creator><dc:description>  A   short note </dc:description><dc:language>fi</dc:language><dc:publisher>Press</dc:publisher><dc:rights>Rights</dc:rights><dc:subject>Drama</dc:subject><dc:subject> Mystery </dc:subject></metadata><manifest>"));
    expect(readImagePackageFromEpub(archive).metadata).toEqual({ title: "A local title", author: "Writer", description: "A   short note", language: "fi", publisher: "Press", rights: "Rights", genres: ["Drama", "Mystery"], rightToLeft: true });
  });

  it("uses spine direction first, then Hub's RTL language fallback", () => {
    const archive = unzipSync(fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt=''/></body></html>"));
    let opf = new TextDecoder().decode(archive["OPS/book.opf"]!);
    opf = opf.replace("<spine page-progression-direction='rtl'>", "<spine page-progression-direction='ltr'>");
    opf = opf.replace("<manifest>", "<metadata><language>ar-EG</language></metadata><manifest>");
    archive["OPS/book.opf"] = text(opf);
    expect(readImagePackageFromEpub(archive).metadata.rightToLeft).toBe(false);
    archive["OPS/book.opf"] = text(opf.replace("page-progression-direction='ltr'", "page-progression-direction='default'"));
    expect(readImagePackageFromEpub(archive).metadata.rightToLeft).toBe(true);
    archive["OPS/book.opf"] = text(opf.replace("<language>ar-EG</language>", "<language>fi</language>"));
    expect(readImagePackageFromEpub(archive).metadata.rightToLeft).toBe(false);
  });

  it("keeps Hub's source title and creator length bounds", () => {
    const archive = unzipSync(fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt=''/></body></html>"));
    const opf = new TextDecoder().decode(archive["OPS/book.opf"]!);
    archive["OPS/book.opf"] = text(opf.replace("<manifest>", `<metadata><title>${"T".repeat(151)}</title><creator>${"A".repeat(91)}</creator></metadata><manifest>`));
    const metadata = readImagePackageFromEpub(archive).metadata;
    expect(metadata.title).toHaveLength(150);
    expect(metadata.author).toHaveLength(90);
  });

  it("promotes OPF cover-image and legacy cover metadata ahead of spine pages", () => {
    for (const marker of [
      "<item id='cover' href='images/cover.png' media-type='IMAGE/PNG' properties='cover-image'/>",
      "<item id='cover' href='images/cover.png' media-type='image/png'/>",
    ]) {
      const archive = unzipSync(fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt=''/></body></html>"));
      const opf = new TextDecoder().decode(archive["OPS/book.opf"]!);
      const withLegacyMeta = marker.includes("properties=") ? "" : "<meta name='cover' content='cover'/>";
      archive["OPS/book.opf"] = text(opf.replace("<manifest>", `<metadata>${withLegacyMeta}</metadata><manifest>${marker}`));
      archive["OPS/images/cover.png"] = new Uint8Array([9, 8, 7]);
      const pages = readImagePackageFromEpub(archive).pages;
      expect(pages[0]).toMatchObject({ path: "OPS/images/cover.png", chapter: "Section 1", cover: true });
      expect(pages[1]).toMatchObject({ path: "OPS/images/two.png", chapter: "Section 1" });
      expect(readImagePagesFromEpub(archive).map(([path]) => path)).toEqual(["OPS/images/two.png", "OPS/images/one.png"]);
    }
  });

  it("keeps image pages when XHTML has alternative text but no visible body prose", () => {
    const epub = fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt='Page 1'/></body></html>");
    expect(readImagePagesFromEpub(unzipSync(epub)).map(([path]) => path)).toEqual(["OPS/images/two.png", "OPS/images/one.png"]);
  });

  it("rejects visible prose instead of silently dropping it", () => {
    const epub = fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><p>Important text</p><img src='../images/one.png'/></body></html>");
    expect(() => readImagePagesFromEpub(unzipSync(epub)))
      .toThrow(/contains visible text/i);
  });

  it("rejects external or package-escaping image references", () => {
    expect(resolveEpubPath("OPS/text/chapter.xhtml", "../../../outside.png")).toBeNull();
    expect(resolveEpubPath("OPS/text/chapter.xhtml", "https://example.org/art.png")).toBeNull();
    const epub = fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='https://example.org/remote.png'/></body></html>");
    expect(() => readImagePagesFromEpub(unzipSync(epub)))
      .toThrow(/no usable local raster image/i);
  });

  it("stops at the 301st page in an image-led chapter", () => {
    const count = 301;
    const manifest = Array.from({ length: count }, (_, index) => `<item id='image${index}' href='images/${index}.png' media-type='image/png'/>`).join("");
    const images = Array.from({ length: count }, (_, index) => `<img src='../images/${index}.png' alt='Page ${index + 1}'/>`).join("");
    const files: Record<string, Uint8Array> = {
      mimetype: text("application/epub+zip"),
      "META-INF/container.xml": text("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
      "OPS/book.opf": text(`<package xmlns='http://www.idpf.org/2007/opf'><manifest><item id='chapter' href='text/chapter.xhtml' media-type='application/xhtml+xml'/>${manifest}</manifest><spine><itemref idref='chapter'/></spine></package>`),
      "OPS/text/chapter.xhtml": text(`<html xmlns='http://www.w3.org/1999/xhtml'><body>${images}</body></html>`),
    };
    for (let index = 0; index < count; index++) files[`OPS/images/${index}.png`] = new Uint8Array([1]);
    expect(() => readImagePagesFromEpub(files)).toThrow(/more than 300 pages/);
  });

  it("rejects DTD/entity declarations and invalid package metadata", () => {
    const epub = fixture("<!DOCTYPE html [<!ENTITY x 'bad'>]><html><body><img src='../images/one.png'/></body></html>");
    expect(() => readImagePagesFromEpub(unzipSync(epub)))
      .toThrow(/unsupported XML declarations/i);
    expect(() => readImagePagesFromEpub({})).toThrow(/valid EPUB package/i);
  });

  it("rejects encrypted EPUBs without trying to decode protected resources", () => {
    const archive = unzipSync(fixture("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/one.png' alt=''/></body></html>"));
    archive["META-INF/encryption.xml"] = text("<encryption xmlns='urn:oasis:names:tc:opendocument:xmlns:container'/>");
    expect(() => readImagePackageFromEpub(archive)).toThrow(/encrypted EPUB resources are not supported; no DRM bypass/i);
  });
});
