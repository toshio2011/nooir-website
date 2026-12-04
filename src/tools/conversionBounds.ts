export const MAX_INPUT_BYTES = 128 * 1024 * 1024;
export const MAX_EXPANDED_BYTES = 256 * 1024 * 1024;
export const MAX_ARCHIVE_ENTRIES = 1200;
export const MAX_OUTPUT_PAGES = 300;
export const MAX_OUTPUT_PIXELS = 40_000_000;
export const MAX_INPUT_IMAGE_PIXELS = 16_000_000;

export function assertInputSize(size: number): void {
  if (!Number.isSafeInteger(size) || size < 0 || size > MAX_INPUT_BYTES) {
    throw new Error("Input exceeds the 128 MiB file limit.");
  }
}

export function assertOutputBounds(count: number, width: number, height: number): void {
  if (!Number.isSafeInteger(count) || count < 1 || count > MAX_OUTPUT_PAGES) {
    throw new Error("Conversion must contain between 1 and 300 output pages.");
  }
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
      width * height > MAX_OUTPUT_PIXELS || count * width * height > MAX_OUTPUT_PIXELS) {
    throw new Error("Conversion exceeds the 40 megapixel total output limit for this device profile.");
  }
}

/** Inspect central directory declarations before fflate expands any member. */
export function assertZipBounds(data: Uint8Array): void {
  if (data.length < 22) throw new Error("Archive is incomplete.");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  for (let index = data.length - 22; index >= Math.max(0, data.length - 65_557); index--) {
    if (view.getUint32(index, true) === 0x06054b50) { end = index; break; }
  }
  if (end < 0) throw new Error("ZIP central directory is missing.");
  const count = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  if (count > MAX_ARCHIVE_ENTRIES || directoryOffset + directorySize > data.length) {
    throw new Error("Archive has too many entries or an invalid directory.");
  }
  let offset = directoryOffset;
  let expandedBytes = 0;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > data.length || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("Archive directory is malformed.");
    }
    const uncompressed = view.getUint32(offset + 24, true);
    if (uncompressed > MAX_EXPANDED_BYTES || (expandedBytes += uncompressed) > MAX_EXPANDED_BYTES) {
      throw new Error("Archive expands beyond the 256 MiB processing limit.");
    }
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  if (offset > directoryOffset + directorySize) throw new Error("Archive directory entry lengths are invalid.");
}
