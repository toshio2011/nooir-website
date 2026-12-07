import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createPdfTextReflowEpub } from "./pdfReflowEpub";
import type { PdfTextLayoutPage } from "./pdfReflowProcessor";
import hubGolden from "../../tests/fixtures/hub-reflow-epub-golden-v1.json";

const page = (pageNumber: number, text: string): PdfTextLayoutPage => ({
  pageNumber, width: 180, height: 240, textCharacters: text.length,
  paragraphs: [{ y: 50, text }], graphicsOperations: [], pictures: [], vectorMarks: 0, opensSection: false,
});

describe("PDF text reflow EPUB writer", () => {
  it.each(hubGolden.cases)("matches the pinned Hub EPUB writer: $format $scenario", ({ format, scenario, members }) => {
    const pages = scenario === "baseline" ? [
      page(1, "First <paragraph> & safe. This synthetic paragraph clears the pinned Hub threshold."),
      page(2, "Second paragraph. This synthetic paragraph also clears the pinned Hub threshold."),
    ] : [
      page(7, "Été <livre> & caractères. This first paragraph clears the Hub text threshold."),
      { ...page(8, "Deuxième page with enough text to verify section ordering in the archive."), opensSection: true },
    ];
    const metadata = scenario === "baseline"
      ? { title: "Fixture & Book", author: "Nooir" }
      : { title: "L'Été & 日本 <Reader>" };
    const archive = unzipSync(createPdfTextReflowEpub(pages, metadata, format as "EPUB2" | "EPUB3"));
    const actual = Object.entries(archive).map(([name, bytes]) => {
      const text = new TextDecoder().decode(bytes)
        .replace(/urn:uuid:[0-9a-f-]{36}/gi, "urn:uuid:<UUID>")
        .replace(/<meta property="dcterms:modified">[^<]+<\/meta>/, '<meta property="dcterms:modified"><MODIFIED></meta>');
      return [name, text] as const;
    });
    expect(actual.map(([name]) => name)).toEqual(members.map(([name]) => name));
    for (const [index, [name, expectedBase64]] of members.entries()) {
      expect(actual[index]![1], `Hub member ${name}`).toBe(Buffer.from(expectedBase64, "base64").toString("utf8"));
    }
  });

  it.each(["EPUB2", "EPUB3"] as const)("writes a valid %s with Hub-compatible EPUB ordering", (format) => {
    const output = createPdfTextReflowEpub([page(1, "First <paragraph> & safe. This synthetic paragraph clears the pinned Hub text threshold."), page(2, "Second paragraph. This synthetic paragraph also clears the pinned Hub text threshold.")],
      { title: "Fixture & Book", author: "Nooir" }, format);
    const view = new DataView(output.buffer, output.byteOffset, output.byteLength);
    expect(view.getUint16(8, true)).toBe(0);
    const files = unzipSync(output);
    expect(Object.keys(files)).toEqual([
      "mimetype", "META-INF/container.xml", "OEBPS/text/s00001.xhtml",
      format === "EPUB3" ? "OEBPS/nav.xhtml" : "OEBPS/toc.ncx", "OEBPS/package.opf",
    ]);
    expect(new TextDecoder().decode(files.mimetype)).toBe("application/epub+zip");
    const xhtml = new TextDecoder().decode(files["OEBPS/text/s00001.xhtml"]);
    expect(xhtml).toContain("First &lt;paragraph&gt; &amp; safe.");
    expect(xhtml.indexOf("First &lt;paragraph&gt;")).toBeLessThan(xhtml.indexOf("Second paragraph."));
    expect(new TextDecoder().decode(files["OEBPS/package.opf"])).toContain("<dc:title>Fixture &amp; Book</dc:title>");
  });

  it("requires an explicit preserved image for artwork instead of silently omitting it", () => {
    expect(() => createPdfTextReflowEpub([
      { ...page(3, "Text beside a chart."), graphicsOperations: ["paintImageXObject"] },
    ], { title: "Artwork" }, "EPUB3")).toThrow(/contains artwork.*render a safe page image/i);
  });

  it("requires an explicit preserved image for visible annotations", () => {
    expect(() => createPdfTextReflowEpub([
      { ...page(3, "Body text that accompanies a visible note annotation."), fallbackReason: "annotations" },
    ], { title: "Annotated" }, "EPUB3")).toThrow(/contains visible annotations.*render a safe page image/i);
  });

  it.each(["EPUB2", "EPUB3"] as const)("preserves mixed text and raster fallback pages in %s", (format) => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pages: PdfTextLayoutPage[] = [
      { ...page(1, ""), textCharacters: 0, paragraphs: [], fallbackReason: "short-or-scanned", fallbackImage: { bytes: jpeg, width: 1, height: 1 } },
      page(2, "This selectable text page is safely above the reflow threshold and stays in source order."),
    ];
    const archive = unzipSync(createPdfTextReflowEpub(pages, { title: "Mixed pages" }, format));
    const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
    expect(archive["OEBPS/images/img00001.jpg"]).toEqual(jpeg);
    expect(xhtml).toContain("../images/img00001.jpg");
    expect(xhtml).toContain("PDF page 1 (image content)");
    expect(new TextDecoder().decode(archive["OEBPS/text/s00002.xhtml"])).toContain("This selectable text page");
    const packageDocument = new TextDecoder().decode(archive["OEBPS/package.opf"]);
    expect(packageDocument).toContain('id="img1" href="images/img00001.jpg" media-type="image/jpeg"');
    expect(packageDocument).toContain('<itemref idref="s1"/><itemref idref="s2"/>');
    if (format === "EPUB3") expect(packageDocument).toContain('properties="cover-image"');
    else expect(packageDocument).toContain('<meta name="cover" content="img1"/>');
  });

  it("rejects malformed or oversized fallback page images before archive writing", () => {
    const jpeg = (length: number) => {
      const bytes = new Uint8Array(length);
      bytes.set([0xff, 0xd8], 0);
      bytes.set([0xff, 0xd9], length - 2);
      return bytes;
    };
    const fallbackPage = (pageNumber: number, bytes: Uint8Array, width = 1, height = 1): PdfTextLayoutPage => ({
      ...page(pageNumber, ""), paragraphs: [], textCharacters: 0, fallbackReason: "artwork",
      fallbackImage: { bytes, width, height },
    });
    expect(() => createPdfTextReflowEpub([fallbackPage(1, jpeg(4), 2000, 2000)], {}, "EPUB3"))
      .toThrow(/invalid or exceed 3.52 megapixels/i);
    expect(() => createPdfTextReflowEpub([fallbackPage(1, jpeg(12 * 1024 * 1024 + 1))], {}, "EPUB3"))
      .toThrow(/not a bounded JPEG/i);
    expect(() => createPdfTextReflowEpub([
      fallbackPage(1, jpeg(11 * 1024 * 1024)), fallbackPage(2, jpeg(11 * 1024 * 1024)),
      fallbackPage(3, jpeg(11 * 1024 * 1024)),
    ], {}, "EPUB3")).toThrow(/32 MiB reflow-image limit/i);
  });

  it("matches Hub drop-cap page-range section boundaries", () => {
    const pages = [page(1, "A normal body paragraph that is safely above the Hub text threshold."),
      { ...page(2, "The opening paragraph continues the chapter with enough actual body text."), opensSection: true }];
    const archive = unzipSync(createPdfTextReflowEpub(pages, { title: "Sectioning" }, "EPUB3"));
    expect(Object.keys(archive).filter((name) => name.startsWith("OEBPS/text/"))).toEqual([
      "OEBPS/text/s00001.xhtml", "OEBPS/text/s00002.xhtml",
    ]);
    const nav = new TextDecoder().decode(archive["OEBPS/nav.xhtml"]);
    expect(nav).toContain("PDF page 1");
    expect(nav).toContain("PDF page 2");
    const opf = new TextDecoder().decode(archive["OEBPS/package.opf"]);
    expect(opf).toContain('<itemref idref="s1"/><itemref idref="s2"/>');
  });

  it("requires extracted text and enforces the page and text limits", () => {
    expect(() => createPdfTextReflowEpub([page(1, "")], {}, "EPUB3")).toThrow(/no extractable text/i);
    expect(() => createPdfTextReflowEpub(Array.from({ length: 301 }, (_, i) => page(i + 1, "x")), {}, "EPUB3"))
      .toThrow(/1–300/);
    expect(() => createPdfTextReflowEpub([page(1, "x".repeat(1_000_001))], {}, "EPUB3"))
      .toThrow(/1,000,000 character/);
    expect(() => createPdfTextReflowEpub([page(1, "A very short line.")], {}, "EPUB3"))
      .toThrow(/too little extractable text.*render a safe page image/i);
  });
});
