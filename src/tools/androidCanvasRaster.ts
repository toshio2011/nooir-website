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
  // SkMatrix's axis-aligned BitmapProc path has a specialized scale/translate
  // inverse (1/scale, then -translation * inverseScale), with each coefficient
  // stored as f32. Keep it distinct from the general affine inverse above.
  const bitmapProcInverseA = rotated ? inverseA : f32(1 / sx);
  const bitmapProcInverseD = rotated ? inverseD : f32(1 / sy);
  const bitmapProcInverseTx = rotated ? inverseTx : f32(-sourceTx * bitmapProcInverseA);
  const bitmapProcInverseTy = rotated ? inverseTy : f32(-sourceTy * bitmapProcInverseD);
  let sourceOpaque = true;
  for (let offset = 3; offset < source.length; offset += 4) {
    if (source[offset] !== 255) { sourceOpaque = false; break; }
  }

  const result = new Uint8ClampedArray(outputWidth * outputHeight * 4);
  result.fill(255);
  const inDestination = (x: number, y: number) => rotation === "clockwise"
    ? x >= outputWidth - (top + drawHeight) && x < outputWidth - top && y >= left && y < left + drawWidth
    : rotation === "counterclockwise"
      ? x >= top && x < top + drawHeight && y >= outputHeight - left - drawWidth && y < outputHeight - left
      : x >= left && x < left + drawWidth && y >= top && y < top + drawHeight;

  if (rotation === "none") {
    const scalarToFixed3232 = (value: number) => Math.trunc(f32(f32(value) * 4294967296));
    const halfFixed = 2147483648;
    const fixedStepX = scalarToFixed3232(bitmapProcInverseA);
    for (let y = top; y < top + drawHeight; y++) {
      // SkBitmapProcState's scale filter maps the first destination pixel to
      // SkFixed3232, subtracts its half-pixel filter bias, then increments that
      // fixed-point coordinate by the inverse scale for each scanline pixel.
      // Re-mapping every pixel independently changes Q4 weights at ties.
      const firstDeviceX = left + 0.5, deviceY = y + 0.5;
      const mappedY = f32(f32(deviceY * bitmapProcInverseD) + bitmapProcInverseTy);
      const fixedY = scalarToFixed3232(mappedY) - halfFixed;
      const mappedFirstX = f32(f32(firstDeviceX * bitmapProcInverseA) + bitmapProcInverseTx);
      let fixedX = scalarToFixed3232(mappedFirstX) - halfFixed;
      const fixedY16 = Math.floor(fixedY / 65536);
      const iy = Math.floor(fixedY16 / 65536);
      const wy = ((Math.floor(fixedY16 / 4096) % 16) + 16) % 16;
      const y0 = clamp(Math.max(region.top, Math.min(region.bottom - 1, iy)), fullSourceHeight - 1) - sourceOriginY;
      const y1 = clamp(Math.max(region.top, Math.min(region.bottom - 1, iy + 1)), fullSourceHeight - 1) - sourceOriginY;
      const weightsY0 = 16 - wy, weightsY1 = wy;
      for (let targetX = left; targetX < left + drawWidth; targetX++) {
        const fixedX16 = Math.floor(fixedX / 65536);
        const ix = Math.floor(fixedX16 / 65536);
        const wx = ((Math.floor(fixedX16 / 4096) % 16) + 16) % 16;
        const x0 = clamp(Math.max(region.left, Math.min(region.right - 1, ix)), fullSourceWidth - 1) - sourceOriginX;
        const x1 = clamp(Math.max(region.left, Math.min(region.right - 1, ix + 1)), fullSourceWidth - 1) - sourceOriginX;
        const weight00 = (16 - wx) * weightsY0, weight01 = wx * weightsY0;
        const weight10 = (16 - wx) * weightsY1, weight11 = wx * weightsY1;
        const tap00 = (y0 * sourceWidth + x0) * 4, tap01 = (y0 * sourceWidth + x1) * 4;
        const tap10 = (y1 * sourceWidth + x0) * 4, tap11 = (y1 * sourceWidth + x1) * 4;
        const dst = (y * outputWidth + targetX) * 4;
        if (sourceOpaque) {
          // This is Skia's filter_32 integer bilerp form: horizontal 4-bit
          // interpolation, followed by the vertical 4-bit interpolation.
          for (let channel = 0; channel < 3; channel++) {
            const top = 16 * source[tap00 + channel]! + (source[tap01 + channel]! - source[tap00 + channel]!) * wx;
            const bottom = 16 * source[tap10 + channel]! + (source[tap11 + channel]! - source[tap10 + channel]!) * wx;
            result[dst + channel] = Math.floor((top * weightsY0 + bottom * weightsY1) / 256);
          }
        } else {
          const alpha00 = source[tap00 + 3]!, alpha01 = source[tap01 + 3]!;
          const alpha10 = source[tap10 + 3]!, alpha11 = source[tap11 + 3]!;
          const alpha = Math.floor((alpha00 * weight00 + alpha01 * weight01 + alpha10 * weight10 + alpha11 * weight11) / 256);
          for (let channel = 0; channel < 3; channel++) {
            const premul00 = Math.floor((source[tap00 + channel]! * alpha00 + 127) / 255);
            const premul01 = Math.floor((source[tap01 + channel]! * alpha01 + 127) / 255);
            const premul10 = Math.floor((source[tap10 + channel]! * alpha10 + 127) / 255);
            const premul11 = Math.floor((source[tap11 + channel]! * alpha11 + 127) / 255);
            const premultiplied = Math.floor((premul00 * weight00 + premul01 * weight01
              + premul10 * weight10 + premul11 * weight11) / 256);
            result[dst + channel] = Math.min(255, premultiplied + 255 - alpha);
          }
        }
        fixedX += fixedStepX;
      }
    }
    return result;
  }

  for (let y = 0; y < outputHeight; y++) for (let x = 0; x < outputWidth; x++) {
    if (!inDestination(x, y)) continue;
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
      const atA = (y0 * sourceWidth + x0) * 4, atB = (y0 * sourceWidth + x1) * 4;
      const atC = (y1 * sourceWidth + x0) * 4, atD = (y1 * sourceWidth + x1) * 4;
      const premul = (at: number) => Math.floor((source[at + channel]! * source[at + 3]! + 127) / 255);
      const sampled = lerpY(lerpX(premul(atA), premul(atB), fractionX), lerpX(premul(atC), premul(atD), fractionX), fractionY);
      const alpha = lerpY(lerpX(source[atA + 3]!, source[atB + 3]!, fractionX),
        lerpX(source[atC + 3]!, source[atD + 3]!, fractionX), fractionY);
      result[dst + channel] = Math.min(255, sampled + 255 - alpha);
    }
    result[dst + 3] = 255;
  }
  return result;
}
