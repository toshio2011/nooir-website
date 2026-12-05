import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { zipSync } from "fflate";

const sourcePage = new Uint8Array(readFileSync(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
const mangaOptions = {
  layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
  orientation: "PORTRAIT", overlapPercent: 0, panelMode: "OFF",
  showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: false,
  minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
};

function archive(pageCount: number): number[] {
  const entries = Object.fromEntries(Array.from({ length: pageCount }, (_, index) => [
    `pages/${String(index + 1).padStart(4, "0")}.png`, sourcePage,
  ]));
  return Array.from(zipSync(entries));
}

async function workerError(page: Page, fileBytes: number[], fileName: string): Promise<string> {
  await page.goto("/");
  return page.evaluate(async ({ zipBytes, name }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<string>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("WebKit bounds worker timed out.")), 45_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "webkit-bounds") return;
          if (event.data.type === "error") { clearTimeout(timeout); resolve(event.data.message); }
          if (event.data.type === "result") { clearTimeout(timeout); reject(new Error("The bounded conversion unexpectedly completed.")); }
        });
        worker.postMessage({
          id: "webkit-bounds", action: "convert",
          file: new File([Uint8Array.from(zipBytes)], name, { type: "application/zip" }),
          device: "x4", format: "EPUB3", title: name, dither: false, renderAlgorithm: "THRESHOLD",
          manga: {
            ...mangaOptions,
            layout: "PAGED", orientation: "PORTRAIT", panelMode: "OFF",
          },
        });
      });
    } finally { worker.terminate(); }
  }, { zipBytes: fileBytes, name: fileName });
}

test("WebKit rejects a 301-page archive before rasterization", async ({ page }) => {
  const message = await workerError(page, archive(301), "too-many-pages.zip");
  expect(message).toMatch(/more than 300 pages/i);
});

test("WebKit stops conversion at the 40-megapixel output budget", async ({ page }) => {
  const message = await workerError(page, archive(105), "pixel-budget.zip");
  expect(message).toMatch(/40 megapixel memory limit/i);
});
