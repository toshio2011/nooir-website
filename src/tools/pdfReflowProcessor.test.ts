import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openPdfTextLayoutStream } from "./pdfReflowProcessor";

describe("local PDF text-layout analysis", () => {
  it("streams positioned text through the Hub paragraph helper", async () => {
    const bytes = new Uint8Array(readFileSync(new URL("../../tests/fixtures/synthetic-pages.pdf", import.meta.url)));
    const stream = await openPdfTextLayoutStream(bytes);
    const pages = [];
    for await (const page of stream.pages) pages.push(page);
    expect(stream.pageCount).toBe(2);
    expect(pages).toEqual([
      { pageNumber: 1, width: 180, height: 240, textCharacters: 22, graphicsOperations: ["constructPath"], opensSection: false, paragraphs: [{ y: 50, text: "Nooir synthetic PDF pa" }] },
      { pageNumber: 2, width: 180, height: 240, textCharacters: 22, graphicsOperations: ["constructPath"], opensSection: false, paragraphs: [{ y: 50, text: "Nooir synthetic PDF pa" }] },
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
