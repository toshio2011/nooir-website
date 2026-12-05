import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";

test("WebKit worker produces a profile-sized Hub-compatible CBZ", async ({ page }) => {
  const source = new Uint8Array(readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url)));
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; details: { format: string; pageCount: number; width: number; height: number } }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("WebKit CBZ worker timed out.")), 30_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "webkit-cbz") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), details: event.data.details });
          }
        });
        worker.postMessage({
          id: "webkit-cbz", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "cover.png", { type: "image/png" }),
          device: "x4", format: "CBZ", title: "WebKit CBZ fixture", dither: false, renderAlgorithm: "THRESHOLD",
          manga: {
            layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
            orientation: "PORTRAIT", overlapPercent: 0, panelMode: "OFF",
            showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: false,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });

  expect(result.details).toMatchObject({ format: "CBZ", pageCount: 1, width: 480, height: 800 });
  const archive = unzipSync(Uint8Array.from(result.bytes));
  expect(Object.keys(archive)).toEqual(["pages/p00001.png", "ComicInfo.xml", "nooir-metadata.json"]);
  const png = archive["pages/p00001.png"]!;
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([480, 800]);
  expect(new TextDecoder().decode(archive["ComicInfo.xml"])).toContain('<Page Image="0" Type="FrontCover" Bookmark="WebKit CBZ fixture"/>');
});
