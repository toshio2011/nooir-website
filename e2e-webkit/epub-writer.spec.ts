import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";

test("WebKit worker produces a profile-sized Hub-compatible EPUB 3", async ({ page }) => {
  // The worker has a 30-second diagnostic timeout; let it report before
  // Playwright tears down the page's evaluation context at the suite default.
  test.setTimeout(45_000);
  const source = new Uint8Array(readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url)));
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; details: { format: string; pageCount: number; width: number; height: number } }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("WebKit EPUB worker timed out.")), 30_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "webkit-epub") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), details: event.data.details });
          }
        });
        worker.postMessage({
          id: "webkit-epub", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "cover.png", { type: "image/png" }),
          device: "x4", format: "EPUB3", title: "WebKit EPUB fixture", dither: false, renderAlgorithm: "THRESHOLD",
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

  expect(result.details).toMatchObject({ format: "EPUB3", pageCount: 1, width: 480, height: 800 });
  const archive = unzipSync(Uint8Array.from(result.bytes));
  expect(Object.keys(archive)).toEqual([
    "mimetype", "META-INF/container.xml", "OEBPS/images/p00001.png", "OEBPS/text/p00001.xhtml",
    "OEBPS/package.opf", "OEBPS/nav.xhtml", "META-INF/nooir-metadata.json",
  ]);
  const view = new DataView(Uint8Array.from(result.bytes).buffer);
  expect(view.getUint16(8, true)).toBe(0);
  const packageOpf = new TextDecoder().decode(archive["OEBPS/package.opf"]);
  expect(packageOpf).toContain('version="3.0"');
  expect(packageOpf).toContain('page-progression-direction="rtl"');
  expect(new TextDecoder().decode(archive["OEBPS/text/p00001.xhtml"])).toContain("../images/p00001.png");
});
