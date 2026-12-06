import { describe, expect, it } from "vitest";
import golden from "../../tests/fixtures/hub-pdf-reflow-golden-v1.json";
import { pdfReflowParagraphs, type PdfFigureBand, type PdfReflowLine } from "./pdfReflowLines";

describe("Nooir Hub PDF text-layout helper parity", () => {
  it("matches Hub paragraphs for synthetic positioned text, drop caps, figures and page numbers", () => {
    expect(golden.hubCommit).toBe("b5edb30235bdf7bb431b03434e708ee856158dbb");
    for (const item of golden.cases) {
      const paragraphs = pdfReflowParagraphs(
        item.lines as PdfReflowLine[], item.pageWidth, item.pageHeight, item.figureBands as PdfFigureBand[],
      );
      expect(paragraphs, item.name).toEqual(item.paragraphs);
    }
  });
});
