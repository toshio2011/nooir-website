import { expect, test } from "@playwright/test";

test("WebKit mobile shell stays within the viewport and settings sheet remains operable", async ({ page }) => {
  await page.goto("/#tools");
  const toolsSection = page.locator("#tools");
  await toolsSection.scrollIntoViewIfNeeded();
  const toolsShell = page.locator(".book-tools-shell");
  await expect(page.getByRole("navigation", { name: "Conversion workflow" })).toBeVisible();
  await toolsShell.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
  await expect(toolsShell).toBeInViewport();
  await expect(page.getByRole("button", { name: "Take a photo" })).toBeVisible();

  const width = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: visualViewport?.width ?? document.documentElement.clientWidth,
  }));
  expect(width.page).toBeLessThanOrEqual(width.viewport + 1);
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-tools-mobile-webkit.png", import.meta.url).pathname, animations: "disabled" });

  await page.locator(".mobile-workflow button").nth(3).click();
  const settings = page.getByRole("dialog", { name: "Conversion settings" });
  await expect(settings).toBeVisible();
  await settings.getByText("Verified panel settings · XTC / XTCH").click();
  await expect(settings.getByLabel("Panel mode")).toBeEnabled();
  await settings.getByLabel("Panel mode").selectOption("PANEL_BY_PANEL");
  await settings.getByLabel("Reading order").selectOption("LTR");
  await settings.getByLabel("Context Peek").selectOption("4");
  await settings.getByLabel("Show full page before panel frames").check();
  const done = settings.getByRole("button", { name: "Done" });
  await done.focus();
  await done.press("Enter");
  await expect(settings).not.toBeVisible();

  await page.setViewportSize({ width: 667, height: 390 });
  const landscapeWidth = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: visualViewport?.width ?? document.documentElement.clientWidth,
  }));
  expect(landscapeWidth.page).toBeLessThanOrEqual(landscapeWidth.viewport + 1);
  await expect(page.getByRole("navigation", { name: "Conversion workflow" })).toBeVisible();
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-tools-mobile-webkit-landscape.png", import.meta.url).pathname, animations: "disabled" });
});
