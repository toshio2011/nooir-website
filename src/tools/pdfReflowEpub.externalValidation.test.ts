import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it } from "vitest";
import { createPdfTextReflowEpub } from "./pdfReflowEpub";

describe("PDF reflow external conformance fixtures", () => {
  it("writes mixed inline and raster fallback pages to EPUB2/3", () => {
    const jpeg = new Uint8Array(readFileSync(new URL("../../tests/fixtures/hub-smart-compression-android-v1/jpeg-88.jpg", import.meta.url)));
    for (const format of ["EPUB2", "EPUB3"] as const) {
      const epub = createPdfTextReflowEpub([
        { pageNumber: 1, width: 300, height: 400, textCharacters: 125, graphicsOperations: [], opensSection: false,
          paragraphs: [{ y: 60, text: "First reflow paragraph includes enough synthetic words to remain a real text page." },
            { y: 180, text: "Second reflow paragraph follows a synthetic image placed between the two text blocks." }],
          pictures: [{ bytes: jpeg, width: 480, height: 800, top: 100, bottom: 150, coversPage: false, spansTextColumn: true }], vectorMarks: 0 },
        { pageNumber: 2, width: 300, height: 400, textCharacters: 0, graphicsOperations: ["constructPath"], opensSection: false,
          paragraphs: [], pictures: [], vectorMarks: 12, fallbackReason: "artwork",
          fallbackImage: { bytes: jpeg, width: 480, height: 800 } },
      ], { title: "Synthetic mixed PDF", author: "Nooir synthetic fixture" }, format);
      writeFileSync(join(tmpdir(), `nooir-mixed-pdf-${format.toLowerCase()}.epub`), epub);
    }
  });
});
