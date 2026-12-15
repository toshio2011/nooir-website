import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { nooirDevRelayPlugin } from "./src/devices/devRelayFixture";

export default defineConfig(({ mode }) => ({
  plugins: [react(), nooirDevRelayPlugin()],
  base: loadEnv(mode, process.cwd(), "VITE_").VITE_BASE_PATH ?? "/",
  worker: { format: "es" },
  optimizeDeps: { include: ["pako", "fast-xml-parser"] },
  build: {
    target: "es2022",
    manifest: true,
    sourcemap: true,
    rollupOptions: { output: { manualChunks: undefined } },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/parity/**/*.test.ts"],
    restoreMocks: true,
  },
}));
