import { expect, test } from "@playwright/test";

test("installs a local app shell and reopens offline without caching user content", async ({ page, context }) => {
  await page.route("https://api.github.com/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.goto("/");
  await expect(page).toHaveTitle(/Nooir/);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) throw new Error("The app shell page is not controlled by the Nooir service worker.");
  });

  const appAssets = await page.evaluate(async () => {
    const names = await caches.keys();
    const urls: string[] = [];
    for (const name of names) {
      if (!name.startsWith("nooir-shell-")) continue;
      const cache = await caches.open(name);
      urls.push(...(await cache.keys()).map((request) => new URL(request.url).pathname));
    }
    return urls;
  });
  expect(appAssets.some((path) => path.endsWith("index.html"))).toBe(true);
  expect(appAssets.some((path) => path.includes("/assets/") && path.endsWith(".js"))).toBe(true);
  expect(appAssets.every((path) => /(?:\/index\.html|\/manifest\.webmanifest|\/icons\/|\/assets\/)/.test(path))).toBe(true);
  expect(appAssets.some((path) => /\.(?:epub|cbz|zip|pdf|xtc|xtch|bin)$/i.test(path))).toBe(false);

  await page.unroute("https://api.github.com/**");
  await context.setOffline(true);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open book tools" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Resources" })).toBeAttached();
  await expect(page.locator("#tools")).toBeAttached();
  const manifest = await page.evaluate(async () => (await caches.open("nooir-shell-v1")).match(new URL("manifest.webmanifest", location.href).href).then((response) => response?.json()));
  expect(manifest).toMatchObject({ short_name: "Nooir", display: "standalone", start_url: "./", scope: "./" });
});
