import { deflateSync } from "fflate";

type FflateLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** Experimental selector port of MihonNooir SmartArchiveCompression.kt at b5edb302. */
export type SmartCompressionMode = "ORIGINAL" | "HIGH" | "BALANCED" | "SMALL";
export type SmartCompressionQuality = {
  exact: boolean;
  psnr: number;
  darkRecall: number;
  worstTileMse: number;
  alphaMatches: boolean;
};
export type SmartCompressionCandidate<T> = {
  value: T;
  bytes: Uint8Array;
  width: number;
  height: number;
  quality: SmartCompressionQuality;
};
export type ArgbRowReader = (y: number, destination: Uint32Array) => void;

/** Measure the raw DEFLATE payload for a specific archive writer level. */
export function rawDeflatePayloadSize(bytes: Uint8Array, level = 6): number {
  if (!Number.isInteger(level) || level < 0 || level > 9) throw new Error("DEFLATE level must be an integer from 0 through 9.");
  return deflateSync(bytes, { level: level as FflateLevel }).byteLength;
}

/** Row-bounded port of Hub's Android ARGB comparison; it does not decode or encode images. */
export function compareSmartCompressionRows(
  width: number,
  height: number,
  original: ArgbRowReader,
  candidate: ArgbRowReader,
): SmartCompressionQuality {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) {
    throw new Error("Smart compression comparison dimensions must be positive integers.");
  }
  const sourceRow = new Uint32Array(width);
  const candidateRow = new Uint32Array(width);
  const tileCount = Math.floor((width - 1) / 128) + 1;
  const tileErrors = new Float64Array(tileCount);
  const tileCounts = new Float64Array(tileCount);
  let totalError = 0;
  let worstTileMse = 0;
  let darkPixels = 0;
  let retainedDarkPixels = 0;
  let alphaMatches = true;
  const luma = (pixel: number) => Math.floor((((pixel >>> 16) & 255) * 299 + ((pixel >>> 8) & 255) * 587 + (pixel & 255) * 114) / 1000);

  for (let y = 0; y < height; y += 1) {
    original(y, sourceRow);
    candidate(y, candidateRow);
    for (let x = 0; x < width; x += 1) {
      const source = sourceRow[x]!;
      const output = candidateRow[x]!;
      if ((source >>> 24) !== (output >>> 24)) alphaMatches = false;
      const dr = ((source >>> 16) & 255) - ((output >>> 16) & 255);
      const dg = ((source >>> 8) & 255) - ((output >>> 8) & 255);
      const db = (source & 255) - (output & 255);
      const error = dr * dr + dg * dg + db * db;
      totalError += error;
      tileErrors[Math.floor(x / 128)]! += error;
      tileCounts[Math.floor(x / 128)]! += 3;
      if (luma(source) < 80) {
        darkPixels += 1;
        if (luma(output) < 128) retainedDarkPixels += 1;
      }
    }
    if (y % 128 === 127 || y === height - 1) {
      for (let tile = 0; tile < tileCount; tile += 1) {
        worstTileMse = Math.max(worstTileMse, tileErrors[tile]! / tileCounts[tile]!);
      }
      tileErrors.fill(0);
      tileCounts.fill(0);
    }
  }
  const meanSquaredError = totalError / (width * height * 3);
  return {
    exact: totalError === 0 && alphaMatches,
    psnr: meanSquaredError === 0 ? Number.POSITIVE_INFINITY : 10 * Math.log10(65025 / meanSquaredError),
    darkRecall: darkPixels === 0 ? 1 : retainedDarkPixels / darkPixels,
    worstTileMse,
    alphaMatches,
  };
}

export function acceptsSmartCompressionQuality(quality: SmartCompressionQuality, mode: SmartCompressionMode): boolean {
  if (!quality.alphaMatches) return false;
  if (quality.exact) return true;
  switch (mode) {
    case "ORIGINAL": return false;
    case "HIGH": return quality.psnr >= 42 && quality.darkRecall >= 0.999 && quality.worstTileMse <= 100;
    case "BALANCED": return quality.psnr >= 36 && quality.darkRecall >= 0.995 && quality.worstTileMse <= 225;
    case "SMALL": return quality.psnr >= 32 && quality.darkRecall >= 0.990 && quality.worstTileMse <= 400;
  }
}

/** Mirrors Hub selection order, strict size comparisons and its 3% lossless fallback. */
export function chooseSmartCompression<T>(
  original: SmartCompressionCandidate<T>,
  alternatives: Iterable<SmartCompressionCandidate<T>>,
  mode: SmartCompressionMode,
  measurePayload: (bytes: Uint8Array) => number = rawDeflatePayloadSize,
): SmartCompressionCandidate<T> {
  if (mode === "ORIGINAL") return original;
  const baselineSize = measurePayload(original.bytes);
  let best = original;
  let bestSize = baselineSize;
  let lossless = original;
  let losslessSize = baselineSize;
  for (const candidate of alternatives) {
    if (candidate.width !== original.width || candidate.height !== original.height || candidate.bytes.byteLength === 0 ||
        !acceptsSmartCompressionQuality(candidate.quality, mode)) continue;
    const size = measurePayload(candidate.bytes);
    if (size < bestSize) {
      best = candidate;
      bestSize = size;
    }
    if (candidate.quality.exact && size < losslessSize) {
      lossless = candidate;
      losslessSize = size;
    }
  }
  return !best.quality.exact && losslessSize <= bestSize * 1.03 ? lossless : best;
}
