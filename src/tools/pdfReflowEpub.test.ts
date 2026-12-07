import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createPdfTextReflowEpub } from "./pdfReflowEpub";
import type { PdfTextLayoutPage } from "./pdfReflowProcessor";

const page = (pageNumber: number, text: string): PdfTextLayoutPage => ({
  pageNumber, width: 180, height: 240, textCharacters: text.length,
  paragraphs: [{ y: 50, text }], graphicsOperations: [],
});

describe("text-only PDF reflow EPUB writer", () => {
  it.each(["EPUB2", "EPUB3"] as const)("writes a valid %s with Hub-compatible EPUB ordering", (format) => {
    const output = createPdfTextReflowEpub([page(1, "First <paragraph> & safe."), page(2, "Second paragraph.")],
      { title: "Fixture & Book", author: "Nooir" }, format);
    const view = new DataView(output.buffer, output.byteOffset, output.byteLength);
    expect(view.getUint16(8, true)).toBe(0);
    const files = unzipSync(output);
    expect(Object.keys(files)).toEqual([
      "mimetype", "META-INF/container.xml", "OEBPS/body.xhtml",
      format === "EPUB3" ? "OEBPS/nav.xhtml" : "OEBPS/toc.ncx", "OEBPS/package.opf",
    ]);
    expect(new TextDecoder().decode(files.mimetype)).toBe("application/epub+zip");
    const xhtml = new TextDecoder().decode(files["OEBPS/body.xhtml"]);
    expect(xhtml).toContain("First &lt;paragraph&gt; &amp; safe.");
    expect(xhtml.indexOf("First &lt;paragraph&gt;")).toBeLessThan(xhtml.indexOf("Second paragraph."));
    expect(new TextDecoder().decode(files["OEBPS/package.opf"])).toContain("<dc:title>Fixture &amp; Book</dc:title>");
  });

  it("refuses pages with artwork rather than silently omitting it", () => {
    expect(() => createPdfTextReflowEpub([
      { ...page(3, "Text beside a chart."), graphicsOperations: ["paintImageXObject"] },
    ], { title: "Artwork" }, "EPUB3")).toThrow(/contains artwork.*image-based PDF conversion/i);
  });

  it("requires extracted text and enforces the page and text limits", () => {
    expect(() => createPdfTextReflowEpub([page(1, "")], {}, "EPUB3")).toThrow(/no extractable text/i);
    expect(() => createPdfTextReflowEpub(Array.from({ length: 301 }, (_, i) => page(i + 1, "x")), {}, "EPUB3"))
      .toThrow(/1–300/);
    expect(() => createPdfTextReflowEpub([page(1, "x".repeat(1_000_001))], {}, "EPUB3"))
      .toThrow(/1,000,000 character/);
  });
});
