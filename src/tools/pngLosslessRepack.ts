import { Inflate } from "fflate";
import { deflate as pakoDeflate } from "pako";

const SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_ENCODED = 32 * 1024 * 1024;
const MAX_INFLATED = 64 * 1024 * 1024;
const INFLATE_CHUNK = 8 * 1024;

type Chunk = { start: number; length: number; type: string };
type FflateInflateState = { p: Uint8Array; s: { f?: number; p?: number } };

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let value = 0; value < table.length; value += 1) {
    let crc = value;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    table[value] = crc >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array, start: number, end: number): number {
  let crc = 0xffffffff;
  for (let index = start; index < end; index += 1) crc = CRC_TABLE[(crc ^ bytes[index]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function readU32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false);
}

function writeU32(bytes: Uint8Array, offset: number, value: number): void {
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint32(offset, value >>> 0, false);
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let start = 0; start < bytes.length; start += 5552) {
    const end = Math.min(start + 5552, bytes.length);
    for (let index = start; index < end; index += 1) {
      a += bytes[index]!;
      b += a;
    }
    a %= 65521;
    b %= 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function inflateStrictZlib(input: Uint8Array): Uint8Array {
  if (input.length < 6) throw new Error("Short zlib stream");
  const cmf = input[0]!;
  const flags = input[1]!;
  if ((cmf & 0x0f) !== 8 || (cmf >>> 4) > 7 || ((cmf << 8) | flags) % 31 !== 0 || (flags & 0x20) !== 0) {
    throw new Error("Unsupported zlib header");
  }

  const deflate = input.subarray(2, input.length - 4);
  if (deflate.length === 0) throw new Error("Empty DEFLATE stream");
  const chunks: Uint8Array[] = [];
  let total = 0;
  const inflater = new Inflate((part) => {
    total += part.length;
    if (total > MAX_INFLATED) throw new Error("PNG inflated data exceeds the limit");
    if (part.length > 0) chunks.push(part.slice());
  });

  for (let offset = 0; offset < deflate.length; offset += INFLATE_CHUNK) {
    const end = Math.min(offset + INFLATE_CHUNK, deflate.length);
    inflater.push(deflate.subarray(offset, end), end === deflate.length);
  }

  // fflate 0.8.3's public streaming callback does not expose the consumed input
  // length. Its pinned Inflate implementation retains unconsumed bytes in `p`;
  // a completed raw stream leaves at most the partially used final byte there.
  // Check this internal state to match Hub Inflater.remaining == 0, including
  // rejection of trailing compressed bytes. fflate is pinned in package-lock.
  const state = inflater as unknown as FflateInflateState;
  const pendingBoundaryByte = state.s.p ? 1 : 0;
  if (state.s.f !== 1 || state.p.length !== pendingBoundaryByte || total === 0) throw new Error("Incomplete or trailing DEFLATE data");

  const output = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  if (readU32(input, input.length - 4) !== adler32(output)) throw new Error("Invalid zlib checksum");
  return output;
}

function chunkType(bytes: Uint8Array, start: number): string {
  return String.fromCharCode(bytes[start + 4]!, bytes[start + 5]!, bytes[start + 6]!, bytes[start + 7]!);
}

function writeChunk(type: string, data: Uint8Array): Uint8Array {
  const result = new Uint8Array(data.length + 12);
  writeU32(result, 0, data.length);
  for (let index = 0; index < 4; index += 1) result[index + 4] = type.charCodeAt(index);
  result.set(data, 8);
  writeU32(result, result.length - 4, crc32(result, 4, result.length - 4));
  return result;
}

/** Lossless port of Hub's experimental PNG scanline repacker; not wired into conversion. */
export function repackPngLosslessly(png: Uint8Array): Uint8Array | null {
  if (png.length < 33 || png.length > MAX_ENCODED) return null;
  for (let index = 0; index < SIGNATURE.length; index += 1) if (png[index] !== SIGNATURE[index]) return null;

  try {
    const chunks: Chunk[] = [];
    const idatParts: Uint8Array[] = [];
    let idatSize = 0;
    let position = 8;
    let sawData = false;
    let endedData = false;
    let endedFile = false;
    while (position < png.length) {
      if (chunks.length >= 10_000 || png.length - position < 12) return null;
      const length = readU32(png, position);
      if (length > png.length - position - 12) return null;
      const type = chunkType(png, position);
      const dataStart = position + 8;
      const crcOffset = dataStart + length;
      if (readU32(png, crcOffset) !== crc32(png, position + 4, crcOffset)) return null;
      if (chunks.length === 0 && (type !== "IHDR" || length !== 13)) return null;
      if (type === "acTL" || type === "fcTL" || type === "fdAT") return null;
      if (type === "IDAT") {
        if (endedData || idatSize + length > MAX_ENCODED) return null;
        idatParts.push(png.subarray(dataStart, crcOffset));
        idatSize += length;
        sawData = true;
      } else if (sawData) {
        endedData = true;
      }
      chunks.push({ start: position, length, type });
      position = crcOffset + 4;
      if (type === "IEND") {
        if (length !== 0 || position !== png.length) return null;
        endedFile = true;
        break;
      }
    }
    if (!sawData || !endedFile || chunks.at(-1)?.type !== "IEND") return null;

    const compressed = new Uint8Array(idatSize);
    let compressedCursor = 0;
    for (const part of idatParts) {
      compressed.set(part, compressedCursor);
      compressedCursor += part.length;
    }
    const scanlines = inflateStrictZlib(compressed);
    // Java's Hub path uses DeflaterOutputStream with BEST_COMPRESSION. Pako's
    // zlib wrapper yields the same stream as that pinned Deflater; fflate's
    // valid zlib stream can differ in length and bytes for unchanged pixels.
    const recompressed = pakoDeflate(scanlines, { level: 9 });

    let outputLength = SIGNATURE.length + recompressed.length + 12;
    for (const chunk of chunks) {
      if (chunk.type !== "IDAT") outputLength += chunk.length + 12;
    }
    const output = new Uint8Array(outputLength);
    output.set(SIGNATURE, 0);
    let cursor = SIGNATURE.length;
    let emittedData = false;
    for (const chunk of chunks) {
      if (chunk.type === "IDAT") {
        if (!emittedData) {
          const idat = writeChunk("IDAT", recompressed);
          output.set(idat, cursor);
          cursor += idat.length;
          emittedData = true;
        }
      } else {
        const rawLength = chunk.length + 12;
        output.set(png.subarray(chunk.start, chunk.start + rawLength), cursor);
        cursor += rawLength;
      }
    }
    return output.length === png.length && output.every((value, index) => value === png[index]) ? null : output;
  } catch {
    return null;
  }
}
