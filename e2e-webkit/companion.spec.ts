import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("WebKit mobile Bookshelf preserves local reading dates without device traffic", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  const sockets: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("websocket", (socket) => sockets.push(socket.url()));

  await page.goto("/#devices");
  const devices = page.locator("#devices");
  await devices.scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();
  const shelf = page.getByRole("region", { name: "Simulated bookshelf" });
  await expect(shelf.getByText("200 sample books")).toBeVisible();
  await shelf.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= (visualViewport?.width ?? innerWidth))).toBe(true);
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-bookshelf-mobile-webkit.png", import.meta.url).pathname, animations: "disabled" });

  await shelf.getByRole("button", { name: /A Field Note/ }).click();
  const reading = shelf.locator(".book-editor-form").nth(1);
  await reading.locator("select").first().selectOption("On Hold");
  await reading.locator('input[type="number"]').fill("42");
  await reading.locator('input[type="date"]').nth(0).fill("2026-12-02");
  await reading.locator('input[type="date"]').nth(1).fill("2026-12-04");
  await reading.getByRole("button", { name: "Save reading state" }).click();
  await expect(shelf.getByRole("status")).toContainText("Page position and reading history were preserved");

  await page.reload();
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();
  const restored = page.getByRole("region", { name: "Simulated bookshelf" });
  await restored.getByRole("button", { name: /A Field Note/ }).click();
  const restoredEditor = restored.getByRole("region", { name: "Edit A Field Note" });
  const restoredReading = restored.locator(".book-editor-form").nth(1);
  await expect(restoredReading.locator("select").first()).toHaveValue("On Hold");
  await expect(restoredReading.locator('input[type="number"]')).toHaveValue("42");
  await expect(restoredReading.locator('input[type="date"]').nth(0)).toHaveValue("2026-12-02");
  await expect(restoredReading.locator('input[type="date"]').nth(1)).toHaveValue("2026-12-04");
  await expect(restoredEditor).toBeVisible();
  await page.getByRole("tab", { name: "Reading Journal" }).click();
  await expect(page.getByRole("region", { name: "Simulated reading journal" }).getByText("Reading history")).toBeVisible();

  expect(requests.some((url) => /192\.168\.|\.local\/(api|files)|\/api\/(book|stats|settings)/i.test(url))).toBe(false);
  expect(sockets.some((url) => /192\.168\.|reader\.local|crosspoint\.local/i.test(url))).toBe(false);
});

test("WebKit mobile selects and executes a local CrossPoint plugin without reader traffic", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  const sockets: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("websocket", (socket) => sockets.push(socket.url()));
  await page.goto("/#devices");
  await page.locator("#devices").scrollIntoViewIfNeeded();
  const picker = page.getByLabel("Select local plugin files");
  await picker.setInputFiles([
    { name: "plugin.js", mimeType: "text/javascript", buffer: Buffer.from("window.CrossPoint.registerPlugin((host,api)=>{const heading=document.createElement('h4');heading.textContent='Local plugin: '+api.name;host.append(heading);api.registerAction('hello',async args=>({message:'Safari local action',value:args.value}));});") },
    { name: "manifest.json", mimeType: "application/json", buffer: Buffer.from('{"title":"Safari fixture"}') },
  ]);
  const frame = page.frameLocator('iframe[title="Safari fixture local plugin"]');
  await expect(frame.getByRole("heading", { name: "Local plugin: local-plugin" })).toBeVisible();
  const runAction = page.getByRole("button", { name: "Run hello" });
  await expect(runAction).toBeVisible();
  await runAction.tap();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText('"message":"Safari local action"');
  await page.getByRole("button", { name: "Restart plugin" }).tap();
  await expect(frame.getByRole("heading", { name: "Local plugin: local-plugin" })).toBeVisible();
  await expect(runAction).toBeVisible();
  await page.getByRole("button", { name: "Save in this browser" }).tap();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText("saved in this browser for offline use");
  await page.reload();
  await page.locator("#devices").scrollIntoViewIfNeeded();
  const restoredFrame = page.frameLocator('iframe[title="Safari fixture local plugin"]');
  await expect(restoredFrame.getByRole("heading", { name: "Local plugin: local-plugin" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove saved plugin" })).toBeVisible();
  expect(requests.some((url) => /192\.168\.|\.local\/(api|files)/i.test(url))).toBe(false);
  expect(sockets.some((url) => /192\.168\.|reader\.local|crosspoint\.local/i.test(url))).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= (visualViewport?.width ?? innerWidth))).toBe(true);
});

test("WebKit mobile imports, restores and filters a manually tagged local resource", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.route("**/resources/catalogs/review/inventory.json", (route) => route.abort());
  await page.goto("/#resources");
  const importPanel = page.getByRole("region", { name: "Import resources from this device" });
  for (const name of ["XTEINK X3", "Original XTEINK X4", "XTEINK X4 Pro", "XTEINK X4 Classic", "BOOX Picco"]) {
    await expect(importPanel.getByLabel(name)).toBeVisible();
  }
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("picco");
  await importPanel.getByLabel("Resource type").selectOption("hyphenation");
  const x3Profile = importPanel.getByLabel("XTEINK X3");
  if (await x3Profile.isChecked()) await x3Profile.uncheck();
  await importPanel.getByLabel("Original XTEINK X4").check();
  await importPanel.getByLabel("BOOX Picco").check();
  const bytes = Buffer.from("synthetic local CPHY resource");
  await importPanel.locator('input[name="resource-file"]').setInputFiles({ name: "local-review.cphyph", mimeType: "application/octet-stream", buffer: bytes });
  await importPanel.getByRole("button", { name: "Import to this browser" }).click();
  const importOutcome = importPanel.getByRole("status").or(importPanel.getByRole("alert"));
  await expect(importOutcome).toBeVisible({ timeout: 15_000 });
  await expect(importPanel.getByRole("status")).toContainText(/SHA-256 [a-f0-9]{64}/);
  await page.reload();
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("picco");
  const restored = page.getByRole("region", { name: "Import resources from this device" });
  await expect(restored.getByText("local-review.cphyph", { exact: true })).toBeVisible();
  const downloadWait = page.waitForEvent("download");
  await restored.getByRole("button", { name: "Save for manual handoff" }).tap();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("local-review.cphyph");
  expect(await readFile((await download.path())!)).toEqual(bytes);
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x3");
  await expect(restored.getByText("local-review.cphyph", { exact: true })).toHaveCount(0);
  expect(requests.some((url) => /192\.168\.|\.local\/(api|files)/i.test(url))).toBe(false);
});
