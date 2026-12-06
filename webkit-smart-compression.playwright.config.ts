import { defineConfig } from "@playwright/test";

const ci = process.env.CI === "true";

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["smart-compression.spec.ts"],
  fullyParallel: false,
  reporter: ci
    ? [["github"], ["list"], ["html", { outputFolder: "playwright-report", open: "never" }]]
    : "list",
  timeout: 45_000,
  use: {
    baseURL: "http://127.0.0.1:4175",
    browserName: "webkit",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ...(ci ? { screenshot: "only-on-failure" as const, trace: "retain-on-failure" as const, video: "retain-on-failure" as const } : {}),
  },
  webServer: {
    command: "npm run dev -- --host 0.0.0.0 --port 4175 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4175",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
