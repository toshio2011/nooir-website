import { expect, test } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";

test("loads and refreshes the direct hash route under the GitHub Pages project path", async ({ page }) => {
  const expectedBasePath = process.env.PWA_BASE_PATH ?? "/";
  const assetResponses: Array<{ pathname: string; status: number }> = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith(`${expectedBasePath}assets/`) && /\.(?:js|css)$/.test(url.pathname)) {
      assetResponses.push({ pathname: url.pathname, status: response.status() });
    }
  });
  const response = await page.goto("./#help");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Nooir/);
  await expect(page.locator("#help")).toBeAttached();
  const firstPath = new URL(page.url());
  expect(firstPath.pathname).toBe(expectedBasePath);
  expect(firstPath.hash).toBe("#help");
  await page.reload();
  await expect(page).toHaveTitle(/Nooir/);
  await expect(page.locator("#help")).toBeAttached();
  expect(new URL(page.url()).pathname).toBe(firstPath.pathname);
  expect(new URL(page.url()).hash).toBe("#help");
  expect(assetResponses.length).toBeGreaterThanOrEqual(2);
  expect(assetResponses.every((asset) => asset.status === 200)).toBe(true);
  expect(assetResponses.every((asset) => asset.pathname.startsWith(`${expectedBasePath}assets/`))).toBe(true);
});

test("updates the local app shell and reopens offline without caching user content", async ({ page, context }) => {
  // Seed the previous release's shell namespace before the new worker installs.
  // Blocking the app bundle keeps the page on the same origin without registering it.
  await page.route("**/assets/*.js", (route) => route.abort());
  await page.goto("./");
  await page.evaluate(async () => {
    const previous = await caches.open("nooir-shell-v1");
    await previous.put(new URL("index.html", location.href), new Response("previous shell"));
  });
  await page.unroute("**/assets/*.js");

  await page.route("https://api.github.com/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.goto("./");
  await expect(page).toHaveTitle(/Nooir/);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  const cacheState = await page.evaluate(async () => {
    const names = await caches.keys();
    const urls: string[] = [];
    for (const name of names) {
      if (!name.startsWith("nooir-shell-")) continue;
      const cache = await caches.open(name);
      urls.push(...(await cache.keys()).map((request) => new URL(request.url).pathname));
    }
    return { names, urls };
  });
  expect(cacheState.names.filter((name) => name.startsWith("nooir-shell-"))).toEqual(["nooir-shell-v4"]);
  const appAssets = cacheState.urls;
  expect(appAssets.some((path) => path.endsWith("index.html"))).toBe(true);
  expect(appAssets.some((path) => path.includes("/assets/") && path.endsWith(".js"))).toBe(true);
  expect(appAssets.some((path) => path.includes("/assets/") && path.endsWith(".css"))).toBe(true);
  expect(appAssets.some((path) => path.includes("pdf.worker") && path.endsWith(".mjs"))).toBe(true);
  expect(appAssets.every((path) => /(?:\/index\.html|\/manifest\.webmanifest|\/icons\/|\/assets\/)/.test(path))).toBe(true);
  expect(appAssets.some((path) => /\.(?:epub|cbz|zip|pdf|xtc|xtch|bin)$/i.test(path))).toBe(false);

  await page.unroute("https://api.github.com/**");
  await context.setOffline(true);
  const offlineResponse = await page.goto("./");
  expect(offlineResponse?.status()).toBe(200);
  expect(offlineResponse?.fromServiceWorker()).toBe(true);
  await expect(page.getByRole("link", { name: "Open book tools" })).toBeVisible();
  const menuButton = page.locator(".menu-toggle");
  const resourcesLink = page.getByRole("link", { name: "Resources" });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    await expect(page.getByRole("button", { name: "Close navigation" })).toHaveAttribute("aria-expanded", "true");
  }
  await expect(resourcesLink).toBeVisible();
  await resourcesLink.click();
  await expect(page).toHaveURL(/#resources$/);
  await expect(page.locator("#resources")).toBeAttached();
  await expect(page.locator("#tools")).toBeAttached();

  // Locally saved plugin bytes survive a reload and execute from the cached
  // app shell while the browser is offline. No reader endpoint is involved.
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByLabel("Select local plugin files").setInputFiles([
    { name: "plugin.js", mimeType: "text/javascript", buffer: Buffer.from("window.CrossPoint.registerPlugin((host,api)=>{const heading=document.createElement('h4');heading.textContent='Offline plugin: '+api.name;host.append(heading);api.registerAction('offline',async()=>({mode:'local'}));});") },
    { name: "manifest.json", mimeType: "application/json", buffer: Buffer.from('{"title":"Offline fixture"}') },
  ]);
  const pluginFrame = page.frameLocator('iframe[title="Offline fixture local plugin"]');
  await expect(pluginFrame.getByRole("heading", { name: "Offline plugin: local-plugin" })).toBeVisible();
  await page.getByRole("button", { name: "Save in this browser" }).click();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText("saved in this browser for offline use");
  const restoredShell = await page.reload();
  expect(restoredShell?.fromServiceWorker()).toBe(true);
  await page.locator("#devices").scrollIntoViewIfNeeded();
  const restoredPluginFrame = page.frameLocator('iframe[title="Offline fixture local plugin"]');
  await expect(restoredPluginFrame.getByRole("heading", { name: "Offline plugin: local-plugin" })).toBeVisible();
  await page.getByRole("button", { name: "Run offline" }).click();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText('{"mode":"local"}');

  await page.locator("#tools").scrollIntoViewIfNeeded();
  await expect(page.locator("#converter-files")).toBeAttached();
  await page.locator(".book-tools-shell").scrollIntoViewIfNeeded();
  const convertAndSave = async () => {
    const mobileActionBar = page.locator(".mobile-action-bar");
    if ((page.viewportSize()?.width ?? 1280) <= 700) {
      await expect(mobileActionBar).toBeVisible();
      const downloadWait = page.waitForEvent("download", { timeout: 20_000 });
      await mobileActionBar.getByRole("button", { name: "Convert next item" }).click();
      await expect(mobileActionBar.getByText("Converted file is ready. Save it or share it with an installed app.")).toBeVisible({ timeout: 20_000 });
      await mobileActionBar.getByRole("button", { name: "Save converted file" }).click();
      return (await downloadWait).suggestedFilename();
    }
    const downloadWait = page.waitForEvent("download", { timeout: 20_000 });
    await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    return (await downloadWait).suggestedFilename();
  };
  const png = await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url));
  await page.locator("#converter-files").setInputFiles({ name: "offline-page.png", mimeType: "image/png", buffer: png });
  expect(await convertAndSave()).toBe("offline-page.xtch");
  const pdf = await readFile(new URL("../tests/fixtures/synthetic-pages.pdf", import.meta.url));
  await page.locator("#converter-files").setInputFiles({ name: "offline-pages.pdf", mimeType: "application/pdf", buffer: pdf });
  expect(await convertAndSave()).toBe("offline-pages.xtch");
  const cachedPathsAfterConversion = await page.evaluate(async () => {
    const cache = await caches.open("nooir-shell-v4");
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  });
  expect(cachedPathsAfterConversion.some((path) => /\.(?:epub|cbz|zip|pdf|xtc|xtch|bin)$/i.test(path))).toBe(false);
  const manifest = await page.evaluate(async () => (await caches.open("nooir-shell-v4")).match(new URL("manifest.webmanifest", location.href).href).then((response) => response?.json()));
  expect(manifest).toMatchObject({ short_name: "Nooir", display: "standalone", start_url: "./", scope: "./" });
});

test.describe("update prompt UI", () => {
test.use({ serviceWorkers: "block" });

test("keeps a waiting PWA update until the reader explicitly requests reload", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle(/Nooir/);
  await page.evaluate(() => {
    const waitingWorker = { messages: [] as unknown[], postMessage(message: unknown) { this.messages.push(message); } };
    (window as Window & { __testWaitingWorker?: typeof waitingWorker }).__testWaitingWorker = waitingWorker;
    window.dispatchEvent(new CustomEvent("nooir-update-ready", { detail: waitingWorker }));
  });
  const notice = page.getByRole("region", { name: "Nooir update available" });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Save your work first");
  const workerMessages = () => page.evaluate(() => (window as Window & { __testWaitingWorker?: { messages: unknown[] } }).__testWaitingWorker?.messages ?? []);
  expect(await workerMessages()).toEqual([]);
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-pwa-update-prompt.png", import.meta.url).pathname, fullPage: false });
  await notice.getByRole("button", { name: "Reload to update" }).click();
  expect(await workerMessages()).toEqual([{ type: "NOOIR_ACTIVATE_UPDATE" }]);
  await expect(notice.getByRole("button")).toHaveText("Updating…");
});
});

test.describe("update prompt timeout", () => {
test.use({ serviceWorkers: "block" });

test("makes the PWA update retryable if activation does not arrive", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle(/Nooir/);
  await page.evaluate(() => {
    const worker = { postMessage() {} };
    window.dispatchEvent(new CustomEvent("nooir-update-ready", { detail: worker }));
  });
  const notice = page.getByRole("region", { name: "Nooir update available" });
  const update = notice.getByRole("button", { name: "Reload to update" });
  await update.click();
  await expect(notice.getByRole("button")).toHaveText("Updating…");
  await expect(notice).toContainText("The update did not activate. Check the connection and try reloading again.", { timeout: 20_000 });
  await expect(update).toBeEnabled();
});
});
