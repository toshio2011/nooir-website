import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { chromium, expect } from "@playwright/test";
import { unzipSync, zipSync } from "fflate";

const pageCount = 100;
const pageWidth = 480;
const pageHeight = 800;
const chromiumPath = process.env.CHROMIUM_PATH ?? "/usr/bin/chromium";
const appUrl = process.env.NOOIR_MEMORY_URL ?? "http://127.0.0.1:4178";
const memoryMode = process.env.NOOIR_MEMORY_MODE ?? "desktop";
const compressionMode = memoryMode === "compression" || memoryMode === "mobile-compression" || memoryMode === "mobile-compression-cancel";
const mobileMode = memoryMode === "mobile" || memoryMode === "mobile-cancel" || memoryMode === "mobile-compression" || memoryMode === "mobile-compression-cancel";
const compressionCancelMode = memoryMode === "mobile-compression-cancel";
const cancelMode = memoryMode === "mobile-cancel" || compressionCancelMode;
const clearQueueMode = process.env.NOOIR_MEMORY_MODE === "desktop-clear";
const compressionMemberMiB = Number(process.env.NOOIR_MEMORY_MEMBER_MIB ?? 32);
assert.ok(Number.isInteger(compressionMemberMiB) && compressionMemberMiB >= 1 && compressionMemberMiB <= 192,
  "synthetic compression member must be between 1 and 192 MiB");

function makeNoisePdf() {
  const chunks = [Buffer.from("%PDF-1.4\n", "ascii")];
  const offsets = [0];
  let fileLength = chunks[0].length;
  const appendObject = (id, parts) => {
    offsets[id] = fileLength;
    for (const part of [Buffer.from(`${id} 0 obj\n`, "ascii"), ...parts, Buffer.from("\nendobj\n", "ascii")]) {
      chunks.push(part);
      fileLength += part.length;
    }
  };

  appendObject(1, [Buffer.from("<< /Type /Catalog /Pages 2 0 R >>", "ascii")]);
  const kids = Array.from({ length: pageCount }, (_, i) => `${3 + 3 * i} 0 R`).join(" ");
  appendObject(2, [Buffer.from(`<< /Type /Pages /Count ${pageCount} /Kids [${kids}] >>`, "ascii")]);
  let state = 0x76543210;
  const pixelBytes = pageWidth * pageHeight;

  for (let i = 0; i < pageCount; i++) {
    const pageId = 3 + 3 * i;
    const imageId = pageId + 1;
    const contentId = pageId + 2;
    appendObject(pageId, [Buffer.from(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      "ascii",
    )]);

    const pixels = Buffer.allocUnsafe(pixelBytes);
    for (let index = 0; index < pixelBytes; index++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      pixels[index] = state >>> 24;
    }
    const compressed = deflateSync(pixels, { level: 1 });
    appendObject(imageId, [
      Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${pageWidth} /Height ${pageHeight} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`, "ascii"),
      compressed,
      Buffer.from("\nendstream", "ascii"),
    ]);

    const content = Buffer.from(`q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ`, "ascii");
    appendObject(contentId, [Buffer.from(`<< /Length ${content.length} >>\nstream\n`, "ascii"), content, Buffer.from("\nendstream", "ascii")]);
  }

  const xrefOffset = fileLength;
  const objectCount = 2 + pageCount * 3;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= objectCount; id++) xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  chunks.push(Buffer.from(xref, "ascii"));
  return Buffer.concat(chunks);
}

function browserTreeRssKiB(rootPid) {
  const lines = execFileSync("ps", ["-e", "-o", "pid=,ppid=,rss="], { encoding: "utf8" }).trim().split("\n");
  const rows = lines.map((line) => line.trim().split(/\s+/).map(Number)).filter((row) => row.length === 3);
  const children = new Map();
  for (const [pid, parentPid] of rows) {
    const siblings = children.get(parentPid) ?? [];
    siblings.push(pid);
    children.set(parentPid, siblings);
  }

  const tree = new Set([rootPid]);
  const pending = [rootPid];
  while (pending.length) {
    for (const childPid of children.get(pending.pop()) ?? []) {
      if (!tree.has(childPid)) {
        tree.add(childPid);
        pending.push(childPid);
      }
    }
  }
  return rows.reduce((sum, [pid, , rss]) => sum + (tree.has(pid) ? rss : 0), 0);
}

assert.equal(process.platform, "linux", "RSS sampling currently requires Linux ps");
const compressionMember = compressionMode ? new Uint8Array(compressionMemberMiB * 1024 * 1024) : null;
if (compressionMember) for (let i = 0; i < compressionMember.length; i++) compressionMember[i] = i % 251;
const inputBytes = compressionMember
  ? zipSync({ "synthetic/payload.bin": compressionMember }, { level: 9 })
  : makeNoisePdf();
assert.ok(inputBytes.byteLength <= 128 * 1024 * 1024, "synthetic input must fit the browser input limit");
const outputDirectory = await mkdtemp(join(tmpdir(), "nooir-memory-bench-"));
const inputPath = join(outputDirectory, compressionMode ? "synthetic-memory.cbz" : "synthetic-100-page-noise.pdf");
await writeFile(inputPath, inputBytes);
const server = await chromium.launchServer({
  headless: true,
  ...(existsSync(chromiumPath) ? { executablePath: chromiumPath } : {}),
  ...(process.platform === "linux" ? { args: ["--no-sandbox"] } : {}),
});
let browser;
let context;
let sampler;

try {
  browser = await chromium.connect(server.wsEndpoint());
  context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  if (mobileMode) await page.setViewportSize({ width: 390, height: 844 });
  const browserPid = server.process().pid;
  const samplePhase = async () => ({
    rssMiB: +(browserTreeRssKiB(browserPid) / 1024).toFixed(1),
    documentHeapMiB: await page.evaluate(() => {
      const used = performance.memory?.usedJSHeapSize;
      return used === undefined ? null : +(used / 1024 / 1024).toFixed(1);
    }),
  });
  const phases = { blank: await samplePhase() };
  await page.goto(`${appUrl}/`);
  phases.home = await samplePhase();
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await page.getByRole("tab", { name: "Universal Book Converter" }).waitFor();
  phases.tools = await samplePhase();
  await page.locator("#converter-format").selectOption(compressionMode ? "COMPRESS" : "EPUB3");
  await page.locator("#converter-files").setInputFiles(inputPath);
  phases.inputLoaded = await samplePhase();
  await page.evaluate(() => {
    const samples = [];
    const read = () => performance.memory?.usedJSHeapSize ?? null;
    samples.push(read());
    const timer = window.setInterval(() => samples.push(read()), 50);
    window.__nooirMemoryTracker = { samples, timer };
  });

  const baselineKiB = browserTreeRssKiB(browserPid);
  let peakKiB = baselineKiB;
  let samples = 0;
  sampler = setInterval(() => {
    peakKiB = Math.max(peakKiB, browserTreeRssKiB(browserPid));
    samples++;
  }, 50);
  const startedAt = Date.now();
  const cdp = await context.newCDPSession(page);
  let outputBytes = null;
  let inspectedPageImages = 0;
  if (cancelMode) {
    let downloadCount = 0;
    page.on("download", () => { downloadCount++; });
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    const queueBar = page.locator(".mobile-action-bar");
    await queueBar.getByRole("button", { name: "Process queued jobs" }).click();
    const firstJob = page.locator(".activity-list li").first();
    await expect(firstJob.locator("small")).toContainText(compressionCancelMode ? "Repacking archive members locally" : "Rendered PDF page", { timeout: 180_000 });
    await queueBar.getByRole("button", { name: "Cancel conversion" }).click();
    await expect(firstJob).toContainText("Cancelled");
    assert.equal(downloadCount, 0, "cancelling must not emit a partial download");
  } else if (memoryMode === "mobile") {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    const queueBar = page.locator(".mobile-action-bar");
    await queueBar.getByRole("button", { name: "Process queued jobs" }).click();
    await queueBar.getByText("Converted file is ready. Save it or share it with an installed app.").waitFor({ state: "visible", timeout: 180_000 });
    await queueBar.getByRole("button", { name: "Discard temporary export" }).click();
    await page.locator(".activity-list li").first().getByText(/temporary output released/).waitFor({ state: "visible" });
  } else {
    const downloadPromise = page.waitForEvent("download", { timeout: 180_000 });
    if (mobileMode) {
      await page.getByRole("tab", { name: /Activity Queue/ }).click();
      await page.locator(".mobile-action-bar").getByRole("button", { name: "Process queued jobs" }).click();
      await page.locator(".mobile-action-bar").getByText("Converted file is ready. Save it or share it with an installed app.").waitFor({ state: "visible", timeout: 180_000 });
      await page.locator(".mobile-action-bar").getByRole("button", { name: "Save converted file" }).click();
    } else await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    const download = await downloadPromise;
    const outputPath = join(outputDirectory, compressionMode ? "synthetic-compressed.cbz" : "synthetic.epub");
    await download.saveAs(outputPath);
    const output = await readFile(outputPath);
    const archive = unzipSync(output);
    if (compressionMember) {
      assert.deepEqual(archive["synthetic/payload.bin"], compressionMember, "compression-only output must preserve the expanded member exactly");
      inspectedPageImages = 0;
    } else {
      inspectedPageImages = Object.keys(archive).filter((name) => /^OEBPS\/images\/p\d+\.png$/.test(name)).length;
      assert.equal(inspectedPageImages, pageCount, "EPUB must contain every synthetic page");
    }
    outputBytes = (await stat(outputPath)).size;
  }
  clearInterval(sampler);
  sampler = undefined;

  const peakAfterConversionKiB = peakKiB;
  if (!mobileMode) await page.waitForTimeout(30_500);
  await cdp.send("HeapProfiler.collectGarbage");
  const afterRelease = await samplePhase();
  let afterQueueClear = null;
  if (clearQueueMode) {
    await page.getByRole("tab", { name: "Universal Book Converter" }).click();
    await page.getByRole("button", { name: "Clear queue" }).click();
    await cdp.send("HeapProfiler.collectGarbage");
    afterQueueClear = await samplePhase();
  }
  await cdp.detach();
  const documentHeap = await page.evaluate(() => {
    clearInterval(window.__nooirMemoryTracker.timer);
    const samples = window.__nooirMemoryTracker.samples.filter(Number.isFinite);
    samples.push(performance.memory?.usedJSHeapSize ?? null);
    const values = samples.filter(Number.isFinite);
    return {
      samples: values.length,
      baselineBytes: values[0] ?? null,
      peakBytes: values.length ? Math.max(...values) : null,
      finalBytes: values.at(-1) ?? null,
    };
  });
  console.log(JSON.stringify({
    chromium: browser.version(),
    mode: compressionCancelMode ? memoryMode : cancelMode ? "mobile-cancel" : compressionMode ? memoryMode : memoryMode === "mobile" ? "mobile-discard" : clearQueueMode ? "desktop-download-url-expiry-and-queue-clear" : "desktop-download-url-expiry",
    phases,
    pageCount: compressionMode ? 0 : pageCount,
    pageDimensions: `${pageWidth}x${pageHeight}`,
    inputBytes: inputBytes.byteLength,
    expandedCompressionMemberBytes: compressionMember?.byteLength ?? null,
    outputBytes,
    inspectedPageImages,
    baselineBrowserTreeRssMiB: +(baselineKiB / 1024).toFixed(1),
    peakBrowserTreeRssMiB: +(peakAfterConversionKiB / 1024).toFixed(1),
    peakIncreaseMiB: +((peakAfterConversionKiB - baselineKiB) / 1024).toFixed(1),
    afterRelease,
    afterQueueClear,
    mainDocumentHeap: {
      samples: documentHeap.samples,
      baselineMiB: documentHeap.baselineBytes === null ? null : +(documentHeap.baselineBytes / 1024 / 1024).toFixed(1),
      peakMiB: documentHeap.peakBytes === null ? null : +(documentHeap.peakBytes / 1024 / 1024).toFixed(1),
      finalMiB: documentHeap.finalBytes === null ? null : +(documentHeap.finalBytes / 1024 / 1024).toFixed(1),
    },
    samples,
    elapsedSeconds: +((Date.now() - startedAt) / 1000).toFixed(1),
    rssNote: "Sum of Chromium process-tree RSS sampled every 50 ms; shared pages are double-counted and this is not a device memory guarantee.",
  }, null, 2));
} finally {
  if (sampler) clearInterval(sampler);
  if (context) await context.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
  await server.close().catch(() => {});
  await rm(outputDirectory, { recursive: true, force: true });
}
