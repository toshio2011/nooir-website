import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { zipSync, unzipSync } from "fflate";

test("homepage exposes all sections and a usable theme control", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Nooir/);
  for (const name of ["Install", "Book tools", "Try", "Hub", "Devices", "What's new", "Help"]) {
    await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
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
  await expect(page.getByRole("heading", { name: "Conversion preview" })).toBeVisible();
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
  await expect(page.getByRole("button", { name: /Manual BIN download unavailable/ })).toBeDisabled();
  await expect(page.getByText(/does not contain the signed nooir-release-manifest.json asset/i)).toBeVisible();
});
