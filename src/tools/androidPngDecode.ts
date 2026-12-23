import { decode } from "fast-png";

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10] as const;
const MAX_PIXELS = 16 * 1024 * 1024;
const f32 = Math.fround;

function chunkType(bytes: Uint8Array, position: number): string {
  return String.fromCharCode(bytes[position + 4]!, bytes[position + 5]!, bytes[position + 6]!, bytes[position + 7]!);
}

function nearestEven(value: number): number {
  const lower = Math.floor(value);
  const fraction = value - lower;
  if (fraction < 0.5) return lower;
  if (fraction > 0.5) return lower + 1;
  return lower % 2 === 0 ? lower : lower + 1;
}

/**
 * Decode an unprofiled, non-interlaced 8-bit RGBA PNG with the same
 * premultiply/unpremultiply boundary as Android API 35 BitmapFactory/getPixels.
 * Returns null for other PNG variants so their existing browser path is kept.
 */
export function decodeAndroidCompatiblePng(input: Uint8Array): { width: number; height: number; rgba: Uint8ClampedArray } | null {
  if (input.length < 33 || !PNG_SIGNATURE.every((value, index) => input[index] === value)) return null;
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  if (chunkType(input, 8) !== "IHDR" || view.getUint32(8, false) !== 13) return null;
  const width = view.getUint32(16, false), height = view.getUint32(20, false);
  const bitDepth = input[24]!, colorType = input[25]!, compression = input[26]!, filter = input[27]!, interlace = input[28]!;
  if (!width || !height || width * height > MAX_PIXELS) throw new Error("Image exceeds the safe 16 megapixel decode limit.");
  if (bitDepth !== 8 || colorType !== 6 || compression !== 0 || filter !== 0 || interlace !== 0) return null;

  let hasTransparency = false;
  let position = 8, sawEnd = false;
  while (position < input.length) {
    if (input.length - position < 12) throw new Error("PNG chunk is truncated.");
    const size = view.getUint32(position, false);
    if (size > input.length - position - 12) throw new Error("PNG chunk exceeds the input length.");
    const type = chunkType(input, position);
    if (type === "iCCP" || type === "sRGB" || type === "gAMA" || type === "cHRM" || type === "acTL" || type === "fcTL" || type === "fdAT") return null;
    if (type === "IEND") { sawEnd = true; break; }
    position += size + 12;
  }
  if (!sawEnd) throw new Error("PNG end marker is missing.");

  const decoded = decode(input, { checkCrc: true });
  if (decoded.width !== width || decoded.height !== height || decoded.depth !== 8 || decoded.channels !== 4 || decoded.data.length !== width * height * 4) return null;
  const rgba = new Uint8ClampedArray(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength);
  for (let offset = 0; offset < rgba.length; offset += 4) {
    const alphaByte = rgba[offset + 3]!;
    if (alphaByte === 255) continue;
    hasTransparency = true;
    const alpha = f32(alphaByte * f32(1 / 255));
    const reciprocalAlpha = f32(1 / alpha);
    for (let channel = 0; channel < 3; channel += 1) {
      const premultipliedByte = Math.floor((rgba[offset + channel]! * alphaByte + 127) / 255);
      const premultiplied = f32(premultipliedByte * f32(1 / 255));
      const unpremultiplied = f32(premultiplied * reciprocalAlpha);
      rgba[offset + channel] = Math.max(0, Math.min(255, nearestEven(f32(unpremultiplied * 255))));
    }
  }
  return hasTransparency ? { width, height, rgba } : null;
}
