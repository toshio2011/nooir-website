import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const systemChromium = process.env.CHROMIUM_PATH ?? "/usr/bin/chromium";
const webkitMobile = process.env.PWA_BROWSER === "webkit";

export default defineConfig({
  testDir: "./e2e-pwa",
  fullyParallel: false,
  reporter: "list",
  timeout: 45_000,
  use: {
    baseURL: "http://127.0.0.1:4174",
    browserName: webkitMobile ? "webkit" : "chromium",
    ...(webkitMobile ? {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    } : {
      launchOptions: { ...(existsSync(systemChromium) ? { executablePath: systemChromium } : {}), args: ["--no-sandbox"] },
    }),
  },
  webServer: {
    command: "npm run build && npm run preview -- --host 0.0.0.0 --port 4174 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4174",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
