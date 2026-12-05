import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const dist = resolve(process.cwd(), "dist");
const manifest = JSON.parse(await readFile(resolve(dist, ".vite/manifest.json"), "utf8"));
const assets = [...new Set(Object.values(manifest)
  .flatMap((entry) => [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])])
  .filter((file) => /\.(?:js|mjs|css)$/i.test(file)))].sort();

if (!assets.length) throw new Error("Vite manifest has no application JavaScript or CSS to cache offline.");

const source = await readFile(resolve("public/service-worker.js"), "utf8");
const marker = "const PRECACHE_ASSETS = [];";
if (!source.includes(marker)) throw new Error("Service worker precache marker is missing.");
const output = source.replace(marker, `const PRECACHE_ASSETS = ${JSON.stringify(assets)};`);
await writeFile(resolve(dist, "service-worker.js"), output);
console.log(`Generated service worker with ${assets.length} versioned app assets.`);
