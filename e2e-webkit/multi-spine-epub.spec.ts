import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { makeMultiSpineIrregularEpub, multiSpineOutputGray } from "../tests/fixtures/multi-spine-irregular-epub";

test("WebKit preserves multi-spine image order and safe-slices irregular source pages", async ({ page }) => {
  const source = makeMultiSpineIrregularEpub();
  await page.goto("/");
  const converted = await page.evaluate(async ({ epubBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; pageCount: number }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("WebKit multi-spine worker timed out.")), 15_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "webkit-multi-spine") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), pageCount: event.data.details.pageCount });
          }
        });
        worker.postMessage({
          id: "webkit-multi-spine", action: "convert",
          file: new File([Uint8Array.from(epubBytes)], "multi-spine-irregular.epub", { type: "application/epub+zip" }),
          device: "x4", format: "CBZ", title: "Multi spine", dither: false, renderAlgorithm: "LEGACY",
          manga: {
            layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true,
            orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF",
            showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { epubBytes: Array.from(source) });

  expect(converted.pageCount).toBe(6);
  const archive = unzipSync(Uint8Array.from(converted.bytes));
  const pageNames = Object.keys(archive).filter((name) => name.startsWith("pages/"));
  expect(pageNames).toEqual(Array.from({ length: 6 }, (_, index) => `pages/p${String(index + 1).padStart(5, "0")}.png`));
  const pages = await page.evaluate(async (base64Pages) => Promise.all(base64Pages.map(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not inspect the WebKit output page.");
    context.drawImage(bitmap, 0, 0);
    const data = context.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data;
    const dimensions = [bitmap.width, bitmap.height];
    const pixel = [data[0], data[1], data[2]];
    bitmap.close();
    return { dimensions, pixel };
  })), pageNames.map((name) => Buffer.from(archive[name]!).toString("base64")));
  expect(pages.map((item) => item.dimensions)).toEqual(Array.from({ length: 6 }, () => [480, 800]));
  expect(pages.map((item) => item.pixel)).toEqual(multiSpineOutputGray.map((gray) => [gray, gray, gray]));
});
