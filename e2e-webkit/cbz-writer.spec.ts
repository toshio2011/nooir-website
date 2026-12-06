import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { makeChapteredCbzArchive } from "../tests/fixtures/multi-spine-irregular-epub";

test("WebKit worker produces a profile-sized Hub-compatible CBZ", async ({ page }) => {
  // The worker has a 30-second diagnostic timeout; let it report before
  // Playwright tears down the page's evaluation context at the suite default.
  test.setTimeout(45_000);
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
  expect(new TextDecoder().decode(archive["ComicInfo.xml"])).toContain('<Page Image="0" Bookmark="cover"/>');
});

test("WebKit preserves Hub archive chapters, first-page policy, and a root cover", async ({ page }) => {
  const source = makeChapteredCbzArchive();
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; pageCount: number }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("WebKit chaptered CBZ worker timed out.")), 15_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "webkit-cbz-chapters") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), pageCount: event.data.details.pageCount });
          }
        });
        worker.postMessage({
          id: "webkit-cbz-chapters", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "reader-source.cbz", { type: "application/vnd.comicbook+zip" }),
          device: "x4", format: "CBZ", title: "Custom output title", dither: false, renderAlgorithm: "LEGACY",
          manga: {
            layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true,
            orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF",
            showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });
  expect(result.pageCount).toBe(5);
  const archive = unzipSync(Uint8Array.from(result.bytes));
  const comicInfo = new TextDecoder().decode(archive["ComicInfo.xml"]);
  expect(comicInfo).toContain('<Page Image="0" Type="FrontCover" Bookmark="Cover"/>');
  expect(comicInfo).toContain('<Page Image="1" Bookmark="reader-source"/>');
  expect(comicInfo).toContain('<Page Image="2" Bookmark="chapter-a"/>');
  expect(comicInfo).toContain('<Page Image="4" Bookmark="chapter-b"/>');
  const pages = Object.keys(archive).filter((name) => name.startsWith("pages/")).map((name) => Buffer.from(archive[name]!).toString("base64"));
  const inspected = await page.evaluate(async (encodedPages) => Promise.all(encodedPages.map(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not inspect WebKit CBZ output.");
    context.drawImage(bitmap, 0, 0);
    const value = context.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data[0];
    const dimensions = [bitmap.width, bitmap.height];
    bitmap.close();
    return { dimensions, value };
  })), pages);
  expect(inspected.map((item) => item.dimensions)).toEqual(Array.from({ length: 5 }, () => [480, 800]));
  expect(inspected.map((item) => item.value)).toEqual([255, 0, 85, 85, 170]);
});
