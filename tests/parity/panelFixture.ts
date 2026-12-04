import { readFileSync } from "node:fs";

export type SyntheticRaster = { width: number; height: number; grayscale: Uint8Array };

export function readPanelFixtures(): Map<string, SyntheticRaster> {
  const lines = readFileSync(new URL("../fixtures/hub-panel-parity-v1.spec", import.meta.url), "utf8").split(/\r?\n/);
  const rasters = new Map<string, SyntheticRaster>();
  let name: string | undefined;
  let current: SyntheticRaster | undefined;
  for (const [lineIndex, raw] of lines.entries()) {
    const line = raw.split("#", 1)[0]!.trim();
    if (!line) continue;
    const fields = line.split(/\s+/);
    if (fields[0] === "case" && fields.length === 5 && !current) {
      name = fields[1]!;
      const width = Number(fields[2]);
      const height = Number(fields[3]);
      const background = Number(fields[4]);
      if (![width, height, background].every(Number.isInteger) || width <= 0 || height <= 0 || background < 0 || background > 255) {
        throw new Error(`Invalid case line ${lineIndex + 1}`);
      }
      const grayscale = new Uint8Array(width * height).fill(background);
      current = { width, height, grayscale };
      continue;
    }
    if (fields[0] === "fill" && fields.length === 6 && current) {
      const [left, top, right, bottom, value] = fields.slice(1).map(Number);
      if (![left, top, right, bottom, value].every(Number.isInteger) || left! < 0 || top! < 0 || right! > current.width || bottom! > current.height || left! >= right! || top! >= bottom! || value! < 0 || value! > 255) {
        throw new Error(`Invalid fill line ${lineIndex + 1}`);
      }
      for (let y = top!; y < bottom!; y++) current.grayscale.fill(value!, y * current.width + left!, y * current.width + right!);
      continue;
    }
    if (fields[0] === "hatch" && fields.length === 8 && current) {
      const [left, top, right, bottom, period, threshold, value] = fields.slice(1).map(Number);
      if (![left, top, right, bottom, period, threshold, value].every(Number.isInteger) ||
        left! < 0 || top! < 0 || right! > current.width || bottom! > current.height ||
        left! >= right! || top! >= bottom! || period! <= 0 || threshold! < 0 || threshold! > period! || value! < 0 || value! > 255) {
        throw new Error(`Invalid hatch line ${lineIndex + 1}`);
      }
      for (let y = top!; y < bottom!; y++) {
        for (let x = left!; x < right!; x++) {
          if ((x + y) % period! < threshold!) current.grayscale[y * current.width + x] = value!;
        }
      }
      continue;
    }
    if (fields[0] === "end" && fields.length === 1 && current && name) {
      if (rasters.has(name)) throw new Error(`Duplicate fixture ${name}`);
      rasters.set(name, current);
      name = undefined;
      current = undefined;
      continue;
    }
    throw new Error(`Invalid fixture spec at line ${lineIndex + 1}`);
  }
  if (current || rasters.size !== 5) throw new Error("Incomplete synthetic panel fixture spec");
  return rasters;
}
