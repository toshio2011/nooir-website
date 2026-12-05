import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "fflate";

const path = process.argv[2] ?? new URL("../tests/fixtures/hub-smart-compression-golden-v1.json", import.meta.url);
const golden = JSON.parse(readFileSync(path, "utf8"));
const payloads = {
  source: Uint8Array.from({ length: 128 }, (_, index) => (index * 73 + 19) % 251),
  lossless: new Uint8Array(16).fill(0x41),
  lossy: new Uint8Array(24).fill(0x42),
  smaller: new Uint8Array(32).fill(0x43),
  "noisy-lossless": Uint8Array.from({ length: 128 }, (_, index) => (index * 37 + 15) % 251),
};

if (golden.hubCommit !== "b5edb30235bdf7bb431b03434e708ee856158dbb") throw new Error("Unexpected Hub smart-compression golden source");
for (const item of golden.payloads) {
  const bytes = payloads[item.name];
  if (!bytes || bytes.length !== item.byteLength) throw new Error(`Missing synthetic payload ${item.name}`);
  for (const level of item.levels) {
    level.fflateRawDeflateBytes = deflateSync(bytes, { level: level.level }).length;
  }
}
writeFileSync(path, `${JSON.stringify(golden)}\n`);

for (const directory of ["hub-smart-compression-android-v1", "hub-smart-compression-alpha-v1", "hub-smart-compression-line-art-v1"]) {
  const androidPath = new URL(`../tests/fixtures/${directory}/hub-android-candidates-v1.json`, import.meta.url);
  if (!existsSync(androidPath)) continue;
  const android = JSON.parse(readFileSync(androidPath, "utf8"));
  if (android.hubCommit !== golden.hubCommit || android.androidApi !== 35) throw new Error(`Unexpected Android compression candidate source in ${directory}`);
  for (const candidate of android.candidates) {
    const extension = candidate.imageType === "PNG" ? "png" : "jpg";
    const bytes = readFileSync(new URL(`../tests/fixtures/${directory}/${candidate.name}.${extension}`, import.meta.url));
    if (bytes.length !== candidate.byteLength) throw new Error(`Android fixture size mismatch for ${directory}/${candidate.name}`);
    for (const level of candidate.levels) level.fflateRawDeflateBytes = deflateSync(bytes, { level: level.level }).length;
  }
  writeFileSync(androidPath, `${JSON.stringify(android)}\n`);
}
