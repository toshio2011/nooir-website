import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createPdfTextReflowEpub } from "./pdfReflowEpub";
import type { PdfTextLayoutPage } from "./pdfReflowProcessor";
import hubGolden from "../../tests/fixtures/hub-reflow-epub-golden-v1.json";

const page = (pageNumber: number, text: string): PdfTextLayoutPage => ({
  pageNumber, width: 180, height: 240, textCharacters: text.length,
  paragraphs: [{ y: 50, text }], graphicsOperations: [], opensSection: false,
});

describe("text-only PDF reflow EPUB writer", () => {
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

  it("refuses pages with artwork rather than silently omitting it", () => {
    expect(() => createPdfTextReflowEpub([
      { ...page(3, "Text beside a chart."), graphicsOperations: ["paintImageXObject"] },
    ], { title: "Artwork" }, "EPUB3")).toThrow(/contains artwork.*image-based PDF conversion/i);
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
      .toThrow(/too little extractable text.*image-based PDF conversion/i);
  });
});
