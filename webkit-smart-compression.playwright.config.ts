import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["smart-compression.spec.ts"],
  fullyParallel: false,
  reporter: "list",
  timeout: 45_000,
  use: {
    baseURL: "http://127.0.0.1:4175",
    browserName: "webkit",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  webServer: {
    command: "npm run dev -- --host 0.0.0.0 --port 4175 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4175",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
