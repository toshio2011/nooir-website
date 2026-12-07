import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

function withExifOrientation(jpeg: Buffer, orientation: number): Buffer {
  const app1 = Buffer.from([
    0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49, 0x2a, 0, 8, 0, 0, 0,
    1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0,
  ]);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, app1.length + 2]), app1, jpeg.subarray(2)]);
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

test("WebKit preserves Android JPEG orientation across XTC, CBZ and EPUB outputs", async ({ page }) => {
  test.setTimeout(45_000);
  const jpeg = readFileSync(new URL("../tests/fixtures/hub-smart-compression-android-v1/jpeg-95.jpg", import.meta.url));
  const exif = withExifOrientation(jpeg, 6);
  await page.goto("/");
  const books = await page.evaluate(async ({ plain, tagged }) => {
    const convert = (bytes: number[], format: string) => new Promise<number[]>((resolve, reject) => {
      const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
      const timeout = window.setTimeout(() => { worker.terminate(); reject(new Error(`WebKit ${format} EXIF conversion timed out.`)); }, 15_000);
      worker.addEventListener("message", (event: MessageEvent) => {
        if (event.data.id !== "webkit-exif-parity") return;
        if (event.data.type === "error") { clearTimeout(timeout); worker.terminate(); reject(new Error(event.data.message)); }
        if (event.data.type === "result") { clearTimeout(timeout); const output = Array.from(new Uint8Array(event.data.bytes)); worker.terminate(); resolve(output); }
      });
      worker.postMessage({
        id: "webkit-exif-parity", action: "convert",
        file: new File([Uint8Array.from(bytes)], "orientation.jpg", { type: "image/jpeg" }),
        device: "x4", format, title: "WebKit EXIF parity", dither: false, renderAlgorithm: "THRESHOLD",
        manga: { layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: false,
          orientation: "PORTRAIT", overlapPercent: 0, panelMode: "OFF", showFullPageBeforeSplits: false,
          contextPeekPercent: 0, enlargeOversizedSplits: false, minimumScreenFillPercent: 50, keepChapterFirstPageWhole: false },
      });
    });
    const result: number[][] = [];
    for (const format of ["XTC", "CBZ", "EPUB2", "EPUB3"]) result.push(await convert(plain, format), await convert(tagged, format));
    return result;
  }, { plain: Array.from(jpeg), tagged: Array.from(exif) });

  const xtcPages = (bytes: number[]) => {
    const book = Uint8Array.from(bytes), view = new DataView(book.buffer, book.byteOffset, book.byteLength), table = Number(view.getBigUint64(24, true));
    return Array.from({ length: view.getUint16(6, true) }, (_, index) => {
      const entry = table + index * 16, offset = Number(view.getBigUint64(entry, true)), length = view.getUint32(entry + 8, true);
      return sha256(book.subarray(offset, offset + length));
    });
  };
  const firstZipPage = (bytes: number[]) => {
    const members = unzipSync(Uint8Array.from(bytes));
    const path = Object.keys(members).find((name) => /(?:pages|images)\/p00001\.(?:png|jpg)$/.test(name));
    expect(path).toBeTruthy();
    return sha256(members[path!]!);
  };
  expect(xtcPages(books[1]!)).toEqual(xtcPages(books[0]!));
  expect(firstZipPage(books[3]!)).toBe(firstZipPage(books[2]!));
  expect(firstZipPage(books[5]!)).toBe(firstZipPage(books[4]!));
  expect(firstZipPage(books[7]!)).toBe(firstZipPage(books[6]!));
});
