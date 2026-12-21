/**
 * Deterministic software equivalent of the Android API 35 filtered
 * drawBitmap(Bitmap, Rect, Rect, Paint) path for source subsets and rotated
 * pages. The arithmetic follows SkMatrix::invertNonIdentity and Skia's
 * clamp_8888 Q15 RasterPipeline bilerp. Full-source, unrotated draws retain
 * Android's legacy BitmapProc path in the caller.
 */
export type AndroidRasterRegion = { left: number; top: number; right: number; bottom: number };

const f32 = Math.fround;
const clamp = (value: number, maximum: number) => Math.max(0, Math.min(maximum, value));
const scaledMult = (a: number, b: number) => (a * b + (1 << 14)) >> 15;

function lerpX(a: number, b: number, fraction: number): number {
  const product = scaledMult(fraction, (b - a) << 7);
  return (((((a + b) << 7) + product + 1) & 0xffff) >>> 1);
}

function lerpY(a: number, b: number, fraction: number): number {
  const product = scaledMult(fraction, b - a);
  return ((((a + b) + product + 0x80) & 0xffff) >>> 8);
}

/** Renders the Android filtered bitmap result over opaque white. */
export function renderAndroidCanvasSubset(
  source: Uint8ClampedArray,
  sourceWidth: number,
  sourceHeight: number,
  outputWidth: number,
  outputHeight: number,
  region: AndroidRasterRegion,
  rotation: "none" | "clockwise" | "counterclockwise",
  sourceOriginX = 0,
  sourceOriginY = 0,
  fullSourceWidth = sourceWidth + sourceOriginX,
  fullSourceHeight = sourceHeight + sourceOriginY,
): Uint8ClampedArray {
  if (source.length !== sourceWidth * sourceHeight * 4 ||
      ![sourceWidth, sourceHeight, outputWidth, outputHeight].every(Number.isInteger) ||
      sourceWidth < 1 || sourceHeight < 1 || outputWidth < 1 || outputHeight < 1 ||
      !(region.right > region.left && region.bottom > region.top)) {
    throw new Error("Invalid source or destination dimensions for Android raster sampling.");
  }

  const rotated = rotation !== "none";
  const rotateClockwise = rotation === "clockwise";
  const viewWidth = rotated ? outputHeight : outputWidth;
  const viewHeight = rotated ? outputWidth : outputHeight;
  const scale = f32(Math.min(f32(viewWidth / (region.right - region.left)), f32(viewHeight / (region.bottom - region.top))));
  const drawWidth = Math.max(1, Math.min(viewWidth, Math.trunc(f32((region.right - region.left) * scale))));
  const drawHeight = Math.max(1, Math.min(viewHeight, Math.trunc(f32((region.bottom - region.top) * scale))));
  const left = Math.floor((viewWidth - drawWidth) / 2);
  const top = Math.floor((viewHeight - drawHeight) / 2);

  // Canvas first maps the source Rect to its integer destination Rect, then
  // applies the Canvas rotation. Android stores each concatenated matrix term
  // as an f32, but SkMatrix computes its inverse determinant in double.
  const sx = f32(drawWidth / (region.right - region.left));
  const sy = f32(drawHeight / (region.bottom - region.top));
  const sourceTx = f32(left - f32(region.left * sx));
  const sourceTy = f32(top - f32(region.top * sy));
  const a = f32(rotated ? 0 : sx);
  const c = f32(rotated ? (rotateClockwise ? -sy : sy) : 0);
  const tx = f32(rotated ? (rotateClockwise ? outputWidth - sourceTy : sourceTy) : sourceTx);
  const b = f32(rotated ? (rotateClockwise ? sx : -sx) : 0);
  const d = f32(rotated ? 0 : sy);
  const ty = f32(rotated ? (rotateClockwise ? sourceTx : outputHeight - sourceTx) : sourceTy);
  const determinant = a * d - b * c;
  const inverseDeterminant = 1 / determinant;
  const inverseA = f32(d * inverseDeterminant);
  const inverseC = f32(-c * inverseDeterminant);
  const inverseTx = f32((c * ty - d * tx) * inverseDeterminant);
  const inverseB = f32(-b * inverseDeterminant);
  const inverseD = f32(a * inverseDeterminant);
  const inverseTy = f32((b * tx - a * ty) * inverseDeterminant);

  const result = new Uint8ClampedArray(outputWidth * outputHeight * 4);
  result.fill(255);
  const inDestination = (x: number, y: number) => rotation === "clockwise"
    ? x >= outputWidth - (top + drawHeight) && x < outputWidth - top && y >= left && y < left + drawWidth
    : rotation === "counterclockwise"
      ? x >= top && x < top + drawHeight && y >= outputHeight - left - drawWidth && y < outputHeight - left
      : x >= left && x < left + drawWidth && y >= top && y < top + drawHeight;

  for (let y = 0; y < outputHeight; y++) for (let x = 0; x < outputWidth; x++) {
    if (!inDestination(x, y)) continue;
    if (rotation === "none") {
      // SkBitmapProc's unrotated legacy scale path reduces bilinear weights
      // to four bits before applying its integer filter-and-scale operation.
      const sourceX = Math.max(region.left, Math.min(region.right - 1,
        region.left + (x - left + 0.5) * (region.right - region.left) / drawWidth - 0.5));
      const sourceY = Math.max(region.top, Math.min(region.bottom - 1,
        region.top + (y - top + 0.5) * (region.bottom - region.top) / drawHeight - 0.5));
      const ix = Math.floor(sourceX), iy = Math.floor(sourceY);
      const x0 = clamp(ix, fullSourceWidth - 1) - sourceOriginX;
      const x1 = clamp(ix + 1, fullSourceWidth - 1) - sourceOriginX;
      const y0 = clamp(iy, fullSourceHeight - 1) - sourceOriginY;
      const y1 = clamp(iy + 1, fullSourceHeight - 1) - sourceOriginY;
      const wx = Math.max(0, Math.min(15, Math.floor((sourceX - ix) * 16)));
      const wy = Math.max(0, Math.min(15, Math.floor((sourceY - iy) * 16)));
      const cross = wx * wy;
      const weights = [256 - 16 * wy - 16 * wx + cross, 16 * wx - cross, 16 * wy - cross, cross];
      const taps = [
        (y0 * sourceWidth + x0) * 4, (y0 * sourceWidth + x1) * 4,
        (y1 * sourceWidth + x0) * 4, (y1 * sourceWidth + x1) * 4,
      ];
      const dst = (y * outputWidth + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        result[dst + channel] = Math.floor(taps.reduce((sum, offset, index) => sum + source[offset + channel]! * weights[index]!, 0) / 256);
      }
      continue;
    }
    const deviceX = f32(x + 0.5), deviceY = f32(y + 0.5);
    const sourceX = f32(f32(deviceX * inverseA) + f32(deviceY * inverseC) + inverseTx);
    const sourceY = f32(f32(deviceX * inverseB) + f32(deviceY * inverseD) + inverseTy);
    const qx = Math.floor(f32(f32(65536 * sourceX) + 0.5)) - 32768;
    const qy = Math.floor(f32(f32(65536 * sourceY) + 0.5)) - 32768;
    const ix = qx >> 16, iy = qy >> 16;
    const fractionX = (qx ^ 0x8000) << 16 >> 16;
    const fractionY = (qy ^ 0x8000) << 16 >> 16;
    const x0 = clamp(ix, fullSourceWidth - 1) - sourceOriginX;
    const x1 = clamp(ix + 1, fullSourceWidth - 1) - sourceOriginX;
    const y0 = clamp(iy, fullSourceHeight - 1) - sourceOriginY;
    const y1 = clamp(iy + 1, fullSourceHeight - 1) - sourceOriginY;
    const dst = (y * outputWidth + x) * 4;
    for (let channel = 0; channel < 3; channel++) {
      const a0 = source[(y0 * sourceWidth + x0) * 4 + channel]!;
      const b0 = source[(y0 * sourceWidth + x1) * 4 + channel]!;
      const c0 = source[(y1 * sourceWidth + x0) * 4 + channel]!;
      const d0 = source[(y1 * sourceWidth + x1) * 4 + channel]!;
      result[dst + channel] = lerpY(lerpX(a0, b0, fractionX), lerpX(c0, d0, fractionX), fractionY);
    }
    result[dst + 3] = 255;
  }
  return result;
}
