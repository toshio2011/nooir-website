import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { makeChapteredCbzArchive } from "../tests/fixtures/multi-spine-irregular-epub";

test("WebKit worker produces a profile-sized Hub-compatible CBZ", async ({ page }) => {
  test.setTimeout(45_000);
  const diagnostics: string[] = [];
  page.on("crash", () => diagnostics.push("page-crashed"));
  page.on("close", () => diagnostics.push("page-closed"));
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      const headers = request.headers();
      const refererPath = headers.referer ? new URL(headers.referer).pathname : "none";
      diagnostics.push(`nav-request:${request.method()}:${new URL(request.url()).pathname}:mode=${headers["sec-fetch-mode"] ?? "unknown"}:user=${headers["sec-fetch-user"] ?? "none"}:referer=${refererPath}`);
    }
  });
  page.on("response", (response) => {
    const request = response.request();
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      diagnostics.push(`nav-response:${response.status()}:${new URL(response.url()).pathname}`);
    }
  });
  page.context().on("response", (response) => {
    if (response.status() < 400) return;
    const request = response.request();
    diagnostics.push(`context-http-error:${response.status()}:${request.method()}:${request.resourceType()}:${new URL(response.url()).pathname}`);
  });
  page.context().on("requestfailed", (request) => {
    const failure = request.failure()?.errorText?.slice(0, 120) ?? "unknown";
    diagnostics.push(`context-request-failed:${request.method()}:${request.resourceType()}:${new URL(request.url()).pathname}:${failure}`);
  });
  page.on("requestfailed", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      diagnostics.push(`nav-request-failed:${request.failure()?.errorText ?? "unknown"}`);
    }
  });
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) diagnostics.push(`main-frame:${new URL(frame.url()).pathname}`);
  });
  page.on("domcontentloaded", () => diagnostics.push("domcontentloaded"));
  page.on("load", () => diagnostics.push("window-load"));
  page.on("pageerror", (error) => diagnostics.push(`page-error:${error.name}:${error.message.slice(0, 160)}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const location = message.location();
    const sourcePath = location.url ? new URL(location.url).pathname : "none";
    diagnostics.push(`console-error:${message.text().replace(/https?:\/\/\S+/g, "[url]").slice(0, 120)}:source=${sourcePath}:${location.lineNumber}:${location.columnNumber}`);
  });
  const source = new Uint8Array(readFileSync(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url)));
  await page.goto("/");
  const documentState = await page.evaluate(() => ({
    path: location.pathname,
    readyState: document.readyState,
    navigationType: performance.getEntriesByType("navigation")[0]?.type ?? "unknown",
  }));
  diagnostics.push(`worker-start:${documentState.path}:state=${documentState.readyState}:navigation=${documentState.navigationType}`);
  let result: { bytes: number[]; details: { format: string; pageCount: number; width: number; height: number } };
  try { result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; details: { format: string; pageCount: number; width: number; height: number } }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("WebKit CBZ worker timed out.")), 30_000);
        worker.addEventListener("error", (event) => { clearTimeout(timeout); reject(new Error(`WebKit worker error: ${event.message.slice(0, 160)}`)); });
        worker.addEventListener("messageerror", () => { clearTimeout(timeout); reject(new Error("WebKit worker returned an unreadable message.")); });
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
  }, { sourceBytes: Array.from(source) }); }
  catch (error) {
    const reason = error instanceof Error ? error.message : "unknown Playwright evaluation error";
    const trace = diagnostics.length ? diagnostics.join(" | ") : "no page crash, navigation, pageerror, or console error recorded";
    throw new Error(`WebKit CBZ worker evaluation failed: ${reason}; sanitized page events: ${trace}`);
  }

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
