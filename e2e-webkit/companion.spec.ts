import { expect, test } from "@playwright/test";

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
