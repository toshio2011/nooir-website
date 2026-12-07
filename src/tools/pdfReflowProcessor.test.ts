import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openPdfTextLayoutStream, pdfPageOpensSection } from "./pdfReflowProcessor";

describe("local PDF text-layout analysis", () => {
  it("matches Hub's decorative drop-cap section-opening threshold and quote handling", () => {
    const body = [
      { text: "An ordinary line of body text", fontSize: 10 },
      { text: "The next line continues the body", fontSize: 10 },
    ];
    expect(pdfPageOpensSection([...body, { text: "K", fontSize: 24 }])).toBe(true);
    expect(pdfPageOpensSection([...body, { text: "“K", fontSize: 24 }])).toBe(true);
    expect(pdfPageOpensSection([...body, { text: "É", fontSize: 24 }])).toBe(true);
    expect(pdfPageOpensSection([...body, { text: "k", fontSize: 24 }])).toBe(false);
    expect(pdfPageOpensSection([...body, { text: "AB", fontSize: 24 }])).toBe(false);
    expect(pdfPageOpensSection([...body, { text: "K", fontSize: 23 }])).toBe(false);
  });

  it("streams positioned text through the Hub paragraph helper", async () => {
    const bytes = new Uint8Array(readFileSync(new URL("../../tests/fixtures/synthetic-pages.pdf", import.meta.url)));
    const stream = await openPdfTextLayoutStream(bytes);
    const pages = [];
    for await (const page of stream.pages) pages.push(page);
    expect(stream.pageCount).toBe(2);
    expect(pages.map(({ pageNumber, width, height, textCharacters, fallbackReason, paragraphs, pictures, vectorMarks }) => ({
      pageNumber, width, height, textCharacters, fallbackReason, paragraphs, pictures, vectorMarks,
    }))).toEqual([
      { pageNumber: 1, width: 180, height: 240, textCharacters: 22, fallbackReason: "short-or-scanned", paragraphs: [{ y: 50, text: "Nooir synthetic PDF pa" }], pictures: [], vectorMarks: 2 },
      { pageNumber: 2, width: 180, height: 240, textCharacters: 22, fallbackReason: "short-or-scanned", paragraphs: [{ y: 50, text: "Nooir synthetic PDF pa" }], pictures: [], vectorMarks: 2 },
    ]);
  });

  it("rejects input outside the bounded local analysis size", async () => {
    await expect(openPdfTextLayoutStream(new Uint8Array())).rejects.toThrow(/128 MiB/);
  });

  it("stops page extraction when the consumer cancels the stream", async () => {
    const bytes = new Uint8Array(readFileSync(new URL("../../tests/fixtures/synthetic-pages.pdf", import.meta.url)));
    const stream = await openPdfTextLayoutStream(bytes);
    const pages = stream.pages;
    expect((await pages.next()).value?.pageNumber).toBe(1);
    await pages.return(undefined);
    expect(await pages.next()).toMatchObject({ done: true });
  });
});
