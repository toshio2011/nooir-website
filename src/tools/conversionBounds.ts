export const MAX_INPUT_BYTES = 128 * 1024 * 1024;
export const MAX_EXPANDED_BYTES = 256 * 1024 * 1024;
export const MAX_ARCHIVE_ENTRIES = 1200;
export const MAX_OUTPUT_PAGES = 300;
export const MAX_OUTPUT_PIXELS = 40_000_000;
export const MAX_INPUT_IMAGE_PIXELS = 16_000_000;
export const MAX_ARCHIVE_ENTRY_NAME_BYTES = 4096;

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

function hasSignature(data: Uint8Array, view: DataView, offset: number, signature: number): boolean {
  return offset >= 0 && offset + 4 <= data.length && view.getUint32(offset, true) === signature;
}

function sameBytes(data: Uint8Array, left: number, right: number, length: number): boolean {
  for (let index = 0; index < length; index += 1) if (data[left + index] !== data[right + index]) return false;
  return true;
}

/** Inspect ZIP directory and local ranges before fflate expands any member. */
export function assertZipBounds(data: Uint8Array): void {
  if (data.length < 22) throw new Error("Archive is incomplete.");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  let directoryBias = 0;
  for (let index = data.length - 22; index >= Math.max(0, data.length - 65_557); index--) {
    if (!hasSignature(data, view, index, 0x06054b50)) continue;
    const commentLength = view.getUint16(index + 20, true);
    if (index + 22 + commentLength !== data.length) continue;
    const directorySize = view.getUint32(index + 12, true);
    const directoryOffset = view.getUint32(index + 16, true);
    const count = view.getUint16(index + 10, true);
    const physicalDirectoryOffset = index - directorySize;
    const bias = physicalDirectoryOffset - directoryOffset;
    // ZIP offsets may omit an executable prefix. Confirm the physical directory
    // boundary and signature so EOCD-shaped bytes inside comments are ignored.
    if (physicalDirectoryOffset < 0 || bias < 0 || (count === 0 && (directoryOffset !== 0 || directorySize !== 0 || index !== 0)) ||
        (count > 0 && !hasSignature(data, view, physicalDirectoryOffset, 0x02014b50))) continue;
    end = index;
    directoryBias = bias;
    break;
  }
  if (end < 0) throw new Error("ZIP central directory is missing.");
  if (view.getUint16(end + 4, true) !== 0 || view.getUint16(end + 6, true) !== 0 ||
      view.getUint16(end + 8, true) !== view.getUint16(end + 10, true)) {
    throw new Error("Multi-disk ZIP archives are not supported.");
  }
  const count = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  const physicalDirectoryOffset = directoryOffset + directoryBias;
  const directoryEnd = physicalDirectoryOffset + directorySize;
  if (count > MAX_ARCHIVE_ENTRIES || directoryEnd !== end || directoryEnd > data.length) {
    throw new Error("Archive has too many entries or an invalid directory.");
  }
  let offset = physicalDirectoryOffset;
  let expandedBytes = 0;
  const names = new Set<string>();
  const localRanges: Array<{ start: number; end: number }> = [];
  for (let index = 0; index < count; index++) {
    if (offset + 46 > directoryEnd || !hasSignature(data, view, offset, 0x02014b50)) {
      throw new Error("Archive directory is malformed.");
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressed = view.getUint32(offset + 20, true);
    const uncompressed = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const startDisk = view.getUint16(offset + 34, true);
    const localOffset = view.getUint32(offset + 42, true) + directoryBias;
    const entryEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (!nameLength || nameLength > MAX_ARCHIVE_ENTRY_NAME_BYTES || entryEnd > directoryEnd) {
      throw new Error("Archive directory entry has an invalid name or length.");
    }
    if (startDisk !== 0 || compressed === 0xffffffff || uncompressed === 0xffffffff || localOffset === 0xffffffff) {
      throw new Error("Split-disk or ZIP64 archive entries are not supported.");
    }
    if (flags & 0x41) throw new Error("Encrypted ZIP members are not supported in browser-local conversion.");
    const nameStart = offset + 46;
    const nameKey = [...data.subarray(nameStart, nameStart + nameLength)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    if (names.has(nameKey)) throw new Error("Archive contains duplicate member names.");
    names.add(nameKey);
    if (uncompressed > MAX_EXPANDED_BYTES || (expandedBytes += uncompressed) > MAX_EXPANDED_BYTES) {
      throw new Error("Archive expands beyond the 256 MiB processing limit.");
    }
    if (localOffset + 30 > physicalDirectoryOffset || !hasSignature(data, view, localOffset, 0x04034b50)) {
      throw new Error("Archive member has an invalid local header offset.");
    }
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localCrc = view.getUint32(localOffset + 14, true);
    const localCompressed = view.getUint32(localOffset + 18, true);
    const localUncompressed = view.getUint32(localOffset + 22, true);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const localNameStart = localOffset + 30;
    const dataStart = localNameStart + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressed;
    const expectedCrc = view.getUint32(offset + 16, true);
    if (localFlags !== flags || localMethod !== method || localNameLength !== nameLength ||
        !sameBytes(data, nameStart, localNameStart, nameLength) || dataStart > physicalDirectoryOffset || dataEnd > physicalDirectoryOffset) {
      throw new Error("Archive member local header disagrees with its directory entry or exceeds the data bounds.");
    }
    let localEnd = dataEnd;
    if (flags & 0x08) {
      if ((localCrc !== 0 && localCrc !== expectedCrc) || (localCompressed !== 0 && localCompressed !== compressed) ||
          (localUncompressed !== 0 && localUncompressed !== uncompressed)) {
        throw new Error("Archive data descriptor conflicts with its local header.");
      }
      let descriptor = dataEnd;
      if (hasSignature(data, view, descriptor, 0x08074b50)) descriptor += 4;
      if (descriptor + 12 > physicalDirectoryOffset || view.getUint32(descriptor, true) !== expectedCrc ||
          view.getUint32(descriptor + 4, true) !== compressed || view.getUint32(descriptor + 8, true) !== uncompressed) {
        throw new Error("Archive member data descriptor is incomplete or inconsistent.");
      }
      localEnd = descriptor + 12;
    } else if (localCrc !== expectedCrc || localCompressed !== compressed || localUncompressed !== uncompressed) {
      throw new Error("Archive member local sizes disagree with its directory entry.");
    }
    localRanges.push({ start: localOffset, end: localEnd });
    offset = entryEnd;
  }
  if (offset < directoryEnd) {
    if (!hasSignature(data, view, offset, 0x05054b50) || offset + 6 > directoryEnd ||
        offset + 6 + view.getUint16(offset + 4, true) !== directoryEnd) {
      throw new Error("Archive directory entry lengths are invalid.");
    }
  } else if (offset !== directoryEnd) {
    throw new Error("Archive directory entry lengths are invalid.");
  }
  localRanges.sort((left, right) => left.start - right.start);
  for (let index = 1; index < localRanges.length; index++) {
    if (localRanges[index - 1]!.end > localRanges[index]!.start) throw new Error("Archive member data ranges overlap.");
  }
}
