function orientationBytes(source: Uint8Array): [number, number] | null {
  if (source.length < 4 || source[0] !== 0xff || source[1] !== 0xd8) return null;
  for (let cursor = 2; cursor + 4 <= source.length;) {
    if (source[cursor] !== 0xff) return null;
    while (cursor < source.length && source[cursor] === 0xff) cursor++;
    if (cursor >= source.length) return null;
    const marker = source[cursor++]!;
    if (marker === 0xda || marker === 0xd9) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (cursor + 2 > source.length) return null;
    const segmentLength = (source[cursor]! << 8) | source[cursor + 1]!;
    const segmentStart = cursor + 2, segmentEnd = cursor + segmentLength;
    if (segmentLength < 2 || segmentEnd > source.length) return null;
    if (marker === 0xe1 && segmentLength >= 16 &&
        source[segmentStart] === 0x45 && source[segmentStart + 1] === 0x78 &&
        source[segmentStart + 2] === 0x69 && source[segmentStart + 3] === 0x66 &&
        source[segmentStart + 4] === 0 && source[segmentStart + 5] === 0) {
      const tiff = segmentStart + 6;
      const little = source[tiff] === 0x49 && source[tiff + 1] === 0x49;
      if (!little && !(source[tiff] === 0x4d && source[tiff + 1] === 0x4d)) return null;
      const u16 = (at: number) => little ? source[at]! | (source[at + 1]! << 8) : (source[at]! << 8) | source[at + 1]!;
      const u32 = (at: number) => little
        ? (source[at]! | (source[at + 1]! << 8) | (source[at + 2]! << 16) | (source[at + 3]! << 24)) >>> 0
        : ((source[at]! << 24) | (source[at + 1]! << 16) | (source[at + 2]! << 8) | source[at + 3]!) >>> 0;
      if (u16(tiff + 2) !== 42) return null;
      const ifd = tiff + u32(tiff + 4);
      if (ifd + 2 > segmentEnd) return null;
      const count = u16(ifd);
      for (let entry = ifd + 2; entry + 12 <= segmentEnd && entry < ifd + 2 + count * 12; entry += 12) {
        if (u16(entry) === 0x0112 && u16(entry + 2) === 3 && u32(entry + 4) === 1) {
          const value = entry + 8;
          if (u16(value) === 1) return null;
          return little ? [value, value + 1] : [value + 1, value];
        }
      }
    }
    cursor = segmentEnd;
  }
  return null;
}

/** Mutate a private decode buffer in place, avoiding a second full-image allocation. */
export function clearJpegExifOrientationInPlace(source: Uint8Array): boolean {
  const bytes = orientationBytes(source);
  if (!bytes) return false;
  source[bytes[0]] = 1;
  source[bytes[1]] = 0;
  return true;
}

/** Non-mutating helper for callers that need to preserve their source view. */
export function clearJpegExifOrientation(source: Uint8Array): Uint8Array {
  const bytes = orientationBytes(source);
  if (!bytes) return source;
  const normalized = source.slice();
  normalized[bytes[0]] = 1;
  normalized[bytes[1]] = 0;
  return normalized;
}
