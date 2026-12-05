import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const systemChromium = process.env.CHROMIUM_PATH ?? "/usr/bin/chromium";
const webkitMobile = process.env.PWA_BROWSER === "webkit";
const mobilePwa = webkitMobile || process.env.PWA_DEVICE === "mobile";
const pwaBasePath = process.env.PWA_BASE_PATH ?? "/";
const viteBasePrefix = pwaBasePath === "/" ? "" : `VITE_BASE_PATH=${pwaBasePath} `;
const previewCommand = pwaBasePath === "/"
  ? "npm run preview -- --host 0.0.0.0 --port 4174 --strictPort --bypass-lock"
  : "node scripts/preview-pwa-pages.mjs";

export default defineConfig({
  testDir: "./e2e-pwa",
  fullyParallel: false,
  reporter: process.env.GITHUB_ACTIONS ? [["list"], ["github"]] : "list",
  timeout: 45_000,
  use: {
    baseURL: `http://127.0.0.1:4174${pwaBasePath}`,
    browserName: webkitMobile ? "webkit" : "chromium",
    ...(mobilePwa ? {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    } : {}),
    ...(!webkitMobile ? {
      launchOptions: { ...(existsSync(systemChromium) ? { executablePath: systemChromium } : {}), args: ["--no-sandbox"] },
    } : {}),
  },
  webServer: {
    command: `${viteBasePrefix}npm run build && ${previewCommand}`,
    ...(pwaBasePath === "/" ? {} : { env: { PWA_BASE_PATH: pwaBasePath } }),
    url: `http://127.0.0.1:4174${pwaBasePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
