import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { zipSync, unzipSync } from "fflate";

type HubGolden = {
  hubCommit: string;
  width: number;
  height: number;
  luminanceHex: string;
  cases: Array<{ name: string; depth: number; algorithm: string; legacyDither: boolean; levelsHex: string; pageHex: string; bookHex: string | null }>;
};
const hubGolden = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-grayscale-golden.json", import.meta.url), "utf8")) as HubGolden;

function makeBlankPdf(pageCount: number): Buffer {
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Count ${pageCount} /Kids [${Array.from({ length: pageCount }, (_, i) => `${3 + i * 2} 0 R`).join(" ")}] >>`);
  for (let i = 0; i < pageCount; i++) {
    const pageId = 3 + i * 2, streamId = pageId + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 520] /Resources << >> /Contents ${streamId} 0 R >>`);
    objects.push("<< /Length 4 >>\nstream\nq Q\nendstream");
  }
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

test("homepage exposes all sections and a usable theme control", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Nooir/);
  for (const name of ["Install", "Book tools", "Try", "Hub", "Resources", "Devices", "What's new", "Help"]) {
    await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Resources" }).click();
  await expect(page.getByText(/Nooir Resources/)).toBeVisible();
  await expect(page.getByText(/no resource packs are published/i)).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("captures the responsive homepage for visual review", async ({ page }) => {
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: 1, tag_name: "v1.0.22", name: "MihonNooir 1.0.22", prerelease: false,
      published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/mihon-nooir/releases/tag/v1.0.22",
      body: "Synthetic visual-review release note.", assets: [],
    }]),
  }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.locator(".release-body").getByText("Synthetic visual-review release note.")).toBeVisible();
  const screenshotDir = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: new URL("nooir-website-desktop.png", screenshotDir).pathname, fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({ path: new URL("nooir-website-dark.png", screenshotDir).pathname, fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: new URL("nooir-website-mobile.png", screenshotDir).pathname, fullPage: true, animations: "disabled" });
});

test("compares Hub and browser grayscale pages side by side", async ({ page }) => {
  const cases = hubGolden.cases.filter((item) => item.name === "xtc-legacy-on" || item.name === "xtch-bayer_8x8-on");
  const input = { width: hubGolden.width, height: hubGolden.height, luminanceHex: hubGolden.luminanceHex, cases, modulePath: "/src/tools/xtc.ts" };
  await page.setViewportSize({ width: 1100, height: 820 });
  await page.goto("/");
  const actual = await page.evaluate(async ({ width, height, luminanceHex, cases: goldenCases, modulePath }) => {
    const xtc = await import(modulePath);
    const hex = (value: string) => Uint8Array.from(value.match(/[a-f0-9]{2}/gi) ?? [], (byte) => Number.parseInt(byte, 16));
    const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const luminance = hex(luminanceHex);
    const rows = goldenCases.map((item) => {
      const format = item.depth === 1 ? "XTC" : "XTCH";
      const page = xtc.quantizeGray(width, height, luminance, item.depth as 1 | 2, item.algorithm as "LEGACY" | "FLOYD_STEINBERG" | "ATKINSON" | "BAYER_8X8" | "THRESHOLD", item.legacyDither);
      return { ...item, format, browserLevels: toHex(page.levels), browserPage: toHex(xtc.encodeXtcPage(page, format)) };
    });

    const wrap = document.createElement("main");
    wrap.style.cssText = "font-family:system-ui,sans-serif;color:#222;background:#f3f0e8;padding:32px;min-height:100vh;box-sizing:border-box";
    const heading = document.createElement("h1"); heading.textContent = "Synthetic Hub ↔ browser core comparison";
    const note = document.createElement("p"); note.textContent = "Same 8 × 8 luminance fixture. This checks grayscale and packed page output only; device image resizing is outside this comparison.";
    wrap.append(heading, note);
    for (const item of rows) {
      const group = document.createElement("section");
      group.style.cssText = "margin:28px 0;padding:20px;border:1px solid #d8d4c9;border-radius:16px;background:#fbfaf6";
      const title = document.createElement("h2"); title.textContent = `${item.format} · ${item.algorithm}${item.algorithm === "LEGACY" ? ` · legacy dithering ${item.legacyDither ? "on" : "off"}` : ""}`;
      const columns = document.createElement("div"); columns.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:24px";
      for (const [label, levelsHex] of [["MihonNooir Hub source output", item.levelsHex], ["Nooir Tools Web output", item.browserLevels]]) {
        const figure = document.createElement("figure"); figure.style.cssText = "margin:0;display:grid;gap:8px;justify-items:center";
        const caption = document.createElement("figcaption"); caption.textContent = label;
        const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
        canvas.style.cssText = "width:320px;height:320px;image-rendering:pixelated;border:1px solid #aaa";
        const ctx = canvas.getContext("2d")!;
        const pixels = new Uint8Array(width * height * 4), levels = hex(levelsHex), max = item.depth === 1 ? 1 : 3;
        for (let i = 0; i < levels.length; i++) { const gray = Math.round(levels[i]! * 255 / max), p = i * 4; pixels[p] = gray; pixels[p + 1] = gray; pixels[p + 2] = gray; pixels[p + 3] = 255; }
        ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
        figure.append(caption, canvas); columns.append(figure);
      }
      group.append(title, columns); wrap.append(group);
    }
    document.body.replaceChildren(wrap);
    return rows.map(({ name, browserLevels, browserPage }) => ({ name, browserLevels, browserPage }));
  }, input);
  expect(actual).toEqual(cases.map((item) => ({ name: item.name, browserLevels: item.levelsHex, browserPage: item.pageHex })));
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/conversion-core-parity.png", import.meta.url).pathname, fullPage: true, animations: "disabled" });
});

test("mobile navigation opens and reaches the converter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const opener = page.getByRole("button", { name: "Open navigation" });
  await opener.click();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Book tools" })).toBeVisible();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Book tools" }).click();
  await expect(page.getByRole("heading", { name: /Your books stay/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
});

test("converts a local CBZ in the worker and inspects the finished XTC bytes", async ({ page }) => {
  await page.goto("/#tools");
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const cbz = zipSync({ "001.png": png, "002.png": png });
  await page.locator("#tools input[type=file]").setInputFiles({
    name: "synthetic.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(cbz),
  });
  await expect(page.getByRole("button", { name: "Convert 1 queued item" })).toBeEnabled();
  const downloadWait = page.waitForEvent("download", { timeout: 15_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  let download;
  try {
    download = await downloadWait;
  } catch {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    const message = await page.locator(".activity-list li small").textContent();
    throw new Error("Conversion failed without a download: " + message);
  }
  expect(download.suggestedFilename()).toBe("synthetic.xtch");
  await expect(page.getByRole("heading", { name: "Source and converted preview" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Original source page/ })).toBeVisible();
  await expect(page.locator("canvas[aria-label='Converted e-ink page']")).toBeVisible();
  const path = await download.path();
  expect(path).toBeTruthy();
  const bytes = new Uint8Array(await readFile(path!));
  const inspectTab = page.getByRole("tab", { name: "Inspect XTC / XTCH" });
  await inspectTab.click();
  await page.locator("#tools input[type=file]").setInputFiles(path!);
  await expect(page.getByText(/XTCH · 2 pages · 480 × 800px/)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("canvas[aria-label='Page 1']")).toBeVisible();
  expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("XTCH");
});

test("renders a synthetic local PDF to XTC and inspects the downloaded pages", async ({ page }) => {
  await page.goto("/#tools");
  await page.getByLabel("Output format").selectOption("XTC");
  const pdf = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-pages.pdf", import.meta.url)));
  await page.locator("#tools input[type=file]").setInputFiles({ name: "synthetic-pages.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  let download;
  try { download = await downloadWait; }
  catch {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    throw new Error("PDF conversion failed: " + await page.locator(".activity-list li small").textContent());
  }
  expect(download.suggestedFilename()).toBe("synthetic-pages.xtc");
  await expect(page.getByRole("img", { name: /Original source page/ })).toBeVisible();
  const path = await download.path();
  await page.getByRole("tab", { name: "Inspect XTC / XTCH" }).click();
  await page.locator("#tools input[type=file]").setInputFiles(path!);
  await expect(page.getByText(/XTC · 2 pages · 480 × 800px/)).toBeVisible({ timeout: 15_000 });
});

test("reports a malformed local PDF without emitting output", async ({ page }) => {
  await page.goto("/#tools");
  await page.locator("#tools input[type=file]").setInputFiles({
    name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a PDF"),
  });
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li")).toContainText("Error", { timeout: 15_000 });
  await expect(page.locator(".activity-list li small")).toContainText(/PDF/i);
  expect(downloaded).toEqual([]);
});

test("cancels a PDF conversion without partial output or starting later queue items", async ({ page }) => {
  await page.goto("/#tools");
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const largePdf = makeBlankPdf(100);
  await page.locator("#tools input[type=file]").setInputFiles([
    { name: "long-book.pdf", mimeType: "application/pdf", buffer: largePdf },
    { name: "waiting.png", mimeType: "image/png", buffer: Buffer.from(png) },
  ]);
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 2 queued items" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li").first().locator("small")).toContainText("Rendered PDF page", { timeout: 20_000 });
  await page.getByRole("button", { name: "Cancel processing" }).click();
  await expect(page.locator(".activity-list li").first()).toContainText("Cancelled");
  await expect(page.locator(".activity-list li").nth(1)).toContainText("Queued");
  expect(downloaded).toEqual([]);
});

test("imports an image-led EPUB in spine order without remote resource access", async ({ page }) => {
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const epub = zipSync({
    mimetype: [Buffer.from("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": Buffer.from("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
    "OPS/book.opf": Buffer.from("<package xmlns='http://www.idpf.org/2007/opf'><manifest><item id='chapter' href='text/chapter.xhtml' media-type='application/xhtml+xml'/><item id='page' href='images/page.png' media-type='image/png'/></manifest><spine page-progression-direction='rtl'><itemref idref='chapter'/></spine></package>"),
    "OPS/text/chapter.xhtml": Buffer.from("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/page.png' alt=''/></body></html>"),
    "OPS/images/page.png": png,
  });
  await page.goto("/#tools");
  await page.locator("#tools input[type=file]").setInputFiles({ name: "synthetic-images.epub", mimeType: "application/epub+zip", buffer: Buffer.from(epub) });
  const downloadWait = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  let download;
  try { download = await downloadWait; }
  catch {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    throw new Error("EPUB conversion failed: " + await page.locator(".activity-list li small").textContent());
  }
  expect(download.suggestedFilename()).toBe("synthetic-images.xtch");
  await expect(page.getByRole("img", { name: /Original source page/ })).toBeVisible();
});

test("compression-only preserves archive members byte-for-byte", async ({ page }) => {
  await page.goto("/#tools");
  await page.getByLabel("Output format").selectOption("COMPRESS");
  const original = new Uint8Array([1, 7, 3, 9, 5]);
  const archive = zipSync({ "assets/readme.bin": original });
  await page.locator("#tools input[type=file]").setInputFiles({ name: "source.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toBe("source_compressed.zip");
  const path = await download.path();
  const expanded = unzipSync(new Uint8Array(await readFile(path!)));
  expect([...expanded["assets/readme.bin"]!]).toEqual([...original]);
});

test("extracts manually supplied public CORS pages into a local EPUB", async ({ page }) => {
  await page.route("https://stories.example/**", (route) => route.fulfill({
    status: 200,
    contentType: "text/html; charset=utf-8",
    headers: { "access-control-allow-origin": "http://127.0.0.1:4173" },
    body: "<!doctype html><html><head><title>Example chapter</title></head><body><article><h1>Example chapter</h1><p>This chapter contains enough public text for the browser reader to extract and save it locally.</p><p>A second paragraph stays in order.</p></article></body></html>",
  }));
  await page.goto("/#tools");
  await page.getByRole("tab", { name: "Web links / novels" }).click();
  await page.getByLabel(/Public HTTPS links/).fill("https://stories.example/novel/chapter-1");
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Create local EPUB" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toMatch(/Example chapter\.epub/);
  const file = new Uint8Array(await readFile(await download.path()!));
  const archive = unzipSync(file);
  expect(new TextDecoder().decode(archive["OEBPS/chapter-1.xhtml"])).toContain("enough public text");
});

test("installation actions remain disabled while the release key is unconfigured", async ({ page }) => {
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: 1, tag_name: "synthetic", name: "Synthetic release", prerelease: false,
      published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/folio-nooir/releases/tag/synthetic",
      body: "Test release", assets: [],
    }]),
  }));
  await page.goto("/#install");
  await expect(page.getByRole("button", { name: /No firmware BIN in this release/ })).toBeDisabled();
  await expect(page.getByText(/does not contain the signed nooir-release-manifest.json asset/i)).toBeVisible();
});

test("offers independent manual BIN download and checks the saved file against GitHub metadata", async ({ page }) => {
  const firmware = Buffer.from([0x01, 0x09, 0x20, 0x7f]);
  const checksum = createHash("sha256").update(firmware).digest("hex");
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: 2, tag_name: "synthetic-manual", name: "Synthetic manual release", prerelease: false,
      published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/folio-nooir/releases/tag/synthetic-manual",
      body: "Synthetic release for the manual download workflow", assets: [
        { id: 3, name: "firmware.bin", size: firmware.byteLength, digest: "sha256:" + checksum, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/synthetic-manual/firmware.bin" },
        { id: 4, name: "SHA256SUMS.txt", size: 80, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/synthetic-manual/SHA256SUMS.txt" },
      ],
    }]),
  }));
  await page.goto("/#install");
  const link = page.getByRole("link", { name: /Download firmware.bin from GitHub/ });
  await expect(link).toHaveAttribute("href", "https://github.com/toshio2011/folio-nooir/releases/download/synthetic-manual/firmware.bin");
  await expect(page.getByRole("link", { name: /download SHA256SUMS.txt/ })).toBeVisible();
  await page.locator("#install input[type=file][accept='.bin,application/octet-stream']").setInputFiles({ name: "firmware.bin", mimeType: "application/octet-stream", buffer: firmware });
  await expect(page.locator(".manual-verify-result")).toContainText(/size and SHA-256 match/i);
  expect(await page.locator(".manual-verify-result").getAttribute("class")).toContain("is-valid");
  await page.locator("#install input[type=file][accept='.bin,application/octet-stream']").setInputFiles({ name: "firmware.bin", mimeType: "application/octet-stream", buffer: Buffer.from([9, 8, 7, 6]) });
  await expect(page.locator(".manual-verify-result")).toContainText(/SHA-256 mismatch/i);
  expect(await page.locator(".manual-verify-result").getAttribute("class")).toContain("is-warn");
});
