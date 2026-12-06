/**
 * TypeScript port of MihonNooir dev.nooir.bridge.XtcCodec and
 * GrayscaleConverter. The corresponding Hub source is MIT licensed;
 * attribution and source commit are recorded in LICENSES/MihonNooir-MIT.txt.
 */
export type XtcFormat = "XTC" | "XTCH";
export type QuantizedPage = { width: number; height: number; levels: Uint8Array };
export type XtcBookChapter = { name: string; firstPage: number; lastPage: number };
export type XtcBookMetadata = {
  author?: string; publisher?: string; language?: string; coverPage?: number | null;
  direction?: "LTR" | "RTL" | "TOP_TO_BOTTOM"; chapters?: readonly XtcBookChapter[];
};
export type GrayMode = "LEGACY" | "FLOYD_STEINBERG" | "ATKINSON" | "BAYER_8X8" | "THRESHOLD";
const grayMap = [3, 1, 2, 0] as const;
const MAX_DIMENSION = 8192;
const MAX_PIXELS = 8_000_000;
const UTF8_ENCODER = new TextEncoder();

const set16 = (v: DataView, p: number, n: number) => v.setUint16(p, n, true);
const set32 = (v: DataView, p: number, n: number) => v.setUint32(p, n, true);
const set64 = (v: DataView, p: number, n: number) => v.setBigUint64(p, BigInt(n), true);
const get16 = (v: DataView, p: number) => v.getUint16(p, true);
const get32 = (v: DataView, p: number) => v.getUint32(p, true);
function get64(v: DataView, p: number): number {
  const n = v.getBigUint64(p, true);
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("XTC index exceeds safe browser limits.");
  return Number(n);
}

export function quantizeGray(width: number, height: number, luminance: Uint8Array, depth: 1 | 2, mode: GrayMode, legacyDither = true): QuantizedPage {
  if (width < 1 || height < 1 || width * height !== luminance.length) throw new Error("Image dimensions do not match decoded pixels.");
  const max = depth === 1 ? 1 : 3;
  const output = new Uint8Array(luminance.length);
  const selected = mode === "LEGACY" ? (legacyDither ? "FLOYD_STEINBERG" : "THRESHOLD") : mode;
  if (selected === "THRESHOLD") {
    for (let i = 0; i < luminance.length; i++) output[i] = Math.floor((luminance[i]! * max + 127) / 255);
    return { width, height, levels: output };
  }
  if (selected === "BAYER_8X8") {
    // Exact ordered matrix and threshold math from Hub's GrayscaleConverter.
    const matrix = [
      0, 48, 12, 60, 3, 51, 15, 63,
      32, 16, 44, 28, 35, 19, 47, 31,
      8, 56, 4, 52, 11, 59, 7, 55,
      40, 24, 36, 20, 43, 27, 39, 23,
      2, 50, 14, 62, 1, 49, 13, 61,
      34, 18, 46, 30, 33, 17, 45, 29,
      10, 58, 6, 54, 9, 57, 5, 53,
      42, 26, 38, 22, 41, 25, 37, 21,
    ];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const index = y * width + x, lum = luminance[index]!;
      const threshold = matrix[(y % 8) * 8 + x % 8]! + 0.5;
      output[index] = depth === 1
        ? (lum > threshold * 255 / 64 ? 1 : 0)
        : Math.max(0, Math.min(max, Math.trunc(lum * 3 / 255 + threshold / 64)));
    }
    return { width, height, levels: output };
  }
  if (selected === "ATKINSON") {
    // Exact six one-eighth diffusion shares from Hub; scratch remains three rows.
    let row = new Int32Array(width + 4), next = new Int32Array(width + 4), after = new Int32Array(width + 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const brightness = Math.max(0, Math.min(255, luminance[index]! + row[x + 2]!));
        const discrete = Math.max(0, Math.min(max, Math.trunc((brightness * max + 127) / 255)));
        output[index] = discrete;
        const error = Math.trunc((brightness - Math.trunc(discrete * 255 / max)) / 8);
        if (x + 1 < width) row[x + 3] += error;
        if (x + 2 < width) row[x + 4] += error;
        if (y + 1 < height) {
          if (x > 0) next[x + 1] += error;
          next[x + 2] += error;
          if (x + 1 < width) next[x + 3] += error;
        }
        if (y + 2 < height) after[x + 2] += error;
      }
      const old = row; row = next; next = after; after = old; after.fill(0);
    }
    return { width, height, levels: output };
  }
  // Same left-to-right Floyd–Steinberg distribution and rounding as Hub.
  let row = new Float32Array(width + 2);
  let next = new Float32Array(width + 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      // Hub uses JVM Float scratch and Float arithmetic at every operation.
      // Float32Array stores are not enough on their own: preserve each JVM
      // rounding point explicitly so browser doubles cannot drift at ties.
      const brightness = Math.max(0, Math.min(255, Math.fround(luminance[i]! + row[x + 1]!)));
      const scaled = Math.fround(Math.fround(Math.fround(brightness * max) / 255) + 0.5);
      const level = Math.max(0, Math.min(max, Math.trunc(scaled)));
      output[i] = level;
      const quantized = Math.fround(Math.fround(level * 255) / max);
      const error = Math.fround(brightness - quantized);
      if (x + 1 < width) row[x + 2] = Math.fround(row[x + 2]! + Math.fround(Math.fround(error * 7) / 16));
      if (y + 1 < height) {
        if (x > 0) next[x] = Math.fround(next[x]! + Math.fround(Math.fround(error * 3) / 16));
        next[x + 1] = Math.fround(next[x + 1]! + Math.fround(Math.fround(error * 5) / 16));
        if (x + 1 < width) next[x + 2] = Math.fround(next[x + 2]! + Math.fround(error / 16));
      }
    }
    const old = row; row = next; next = old; next.fill(0);
  }
  return { width, height, levels: output };
}

export function encodeXtcPage(page: QuantizedPage, format: XtcFormat): Uint8Array {
  const w = page.width, h = page.height, depth = format === "XTC" ? 1 : 2;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 65535 || h > 65535 || w * h !== page.levels.length) throw new Error("Invalid XTC page dimensions.");
  if (w > MAX_DIMENSION || h > MAX_DIMENSION || w * h > MAX_PIXELS) throw new Error("Page exceeds safe preview dimensions.");
  if (depth === 2 && h % 8 !== 0) throw new Error("XTCH requires a height divisible by 8 pixels, matching Nooir Hub.");
  const rowBytes = Math.ceil(w / 8), columnBytes = Math.ceil(h / 8);
  const bitmapSize = depth === 1 ? rowBytes * h : 2 * w * columnBytes;
  const out = new Uint8Array(22 + bitmapSize), view = new DataView(out.buffer);
  out.set(depth === 1 ? [0x58, 0x54, 0x47, 0] : [0x58, 0x54, 0x48, 0]);
  set16(view, 4, w); set16(view, 6, h); set32(view, 10, bitmapSize);
  if (depth === 1) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const level = page.levels[y * w + x]!;
      if (level > 1) throw new Error("XTC page level is outside 0..1.");
      if (level) out[22 + y * rowBytes + (x >> 3)]! |= 0x80 >>> (x % 8);
    }
  } else {
    const planeLength = w * columnBytes;
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      const level = page.levels[y * w + x]!;
      if (level > 3) throw new Error("XTCH page level is outside 0..3.");
      const stored = grayMap[level]!, pos = 22 + (w - 1 - x) * columnBytes + (y >> 3), mask = 0x80 >>> (y % 8);
      if (stored & 2) out[pos]! |= mask;
      if (stored & 1) out[pos + planeLength]! |= mask;
    }
  }
  return out;
}

function writeFixedUtf8(target: Uint8Array, offset: number, length: number, value: string): void {
  let position = offset;
  for (const codePoint of value) {
    const bytes = UTF8_ENCODER.encode(codePoint);
    if (position + bytes.length >= offset + length) break;
    target.set(bytes, position);
    position += bytes.length;
  }
}

export function writeXtcBook(
  format: XtcFormat, pages: readonly QuantizedPage[], title: string,
  createdSeconds = Math.floor(Date.now() / 1000), metadata: XtcBookMetadata = {},
): Uint8Array {
  if (!pages.length || pages.length > 65535) throw new Error("Choose between 1 and 65,535 pages.");
  const chapters = metadata.chapters ?? [];
  if (chapters.length > pages.length) throw new Error("XTC book has more chapters than pages.");
  for (const chapter of chapters) if (!Number.isInteger(chapter.firstPage) || !Number.isInteger(chapter.lastPage) ||
      chapter.firstPage < 0 || chapter.lastPage < chapter.firstPage || chapter.lastPage >= pages.length) {
    throw new Error(`Chapter '${chapter.name}' refers to pages outside the exported book.`);
  }
  if (metadata.coverPage !== undefined && metadata.coverPage !== null &&
      (!Number.isInteger(metadata.coverPage) || metadata.coverPage < 0 || metadata.coverPage >= pages.length)) {
    throw new Error("XTC cover page is outside the exported book.");
  }
  const encoded = pages.map((p) => encodeXtcPage(p, format));
  const chapterOffset = 312;
  const table = chapterOffset + chapters.length * 96, pageData = table + pages.length * 16;
  const total = pageData + encoded.reduce((n, p) => n + p.length, 0);
  if (!Number.isSafeInteger(total) || total > 256 * 1024 * 1024) throw new Error("Output exceeds the 256 MiB browser limit.");
  const out = new Uint8Array(total), view = new DataView(out.buffer);
  out.set(format === "XTC" ? [0x58, 0x54, 0x43, 0] : [0x58, 0x54, 0x43, 0x48]);
  out[4] = 1; set16(view, 6, pages.length);
  out[8] = metadata.direction === "LTR" ? 0 : metadata.direction === "TOP_TO_BOTTOM" ? 2 : 1;
  out[9] = 1; out[11] = chapters.length ? 1 : 0;
  set32(view, 12, 1); set64(view, 16, 56); set64(view, 24, table); set64(view, 32, pageData); set64(view, 40, 0);
  if (chapters.length) set32(view, 48, chapterOffset);
  const meta = out.subarray(56, 312);
  writeFixedUtf8(meta, 0, 128, title);
  writeFixedUtf8(meta, 128, 64, metadata.author ?? "");
  writeFixedUtf8(meta, 192, 32, metadata.publisher ?? "");
  writeFixedUtf8(meta, 224, 16, metadata.language ?? "");
  set32(new DataView(meta.buffer, meta.byteOffset, meta.byteLength), 240, createdSeconds);
  // Hub's BookMetadata default has no selected cover and writes the sentinel.
  set16(new DataView(meta.buffer, meta.byteOffset, meta.byteLength), 244, metadata.coverPage ?? 0xffff);
  set16(new DataView(meta.buffer, meta.byteOffset, meta.byteLength), 246, chapters.length);
  chapters.forEach((chapter, index) => {
    const at = chapterOffset + index * 96;
    writeFixedUtf8(out, at, 80, chapter.name);
    set16(view, at + 80, chapter.firstPage + 1);
    set16(view, at + 82, chapter.lastPage + 1);
  });
  let pos = pageData;
  pages.forEach((page, i) => {
    const bytes = encoded[i]!, at = table + i * 16;
    set64(view, at, pos); set32(view, at + 8, bytes.length); set16(view, at + 12, page.width); set16(view, at + 14, page.height);
    out.set(bytes, pos); pos += bytes.length;
  });
  return out;
}

/** Decoded inspector pixels are already expanded to 8-bit grayscale values. */
export type XtcThumbnail = { width: number; height: number; pixels: Uint8Array };
export type XtcInspection = {
  format: XtcFormat; pageCount: number; title: string; author: string; publisher: string; language: string;
  direction: "LTR" | "RTL" | "TOP_TO_BOTTOM"; coverPage: number | null; chapters: XtcBookChapter[];
  width: number; height: number; thumbnails: XtcThumbnail[];
};
export function inspectXtcBook(data: Uint8Array, thumbnailLimit = 6): XtcInspection {
  if (data.length < 56) throw new Error("Truncated XTC/XTCH header.");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const magic = new TextDecoder().decode(data.subarray(0, 4));
  const format: XtcFormat = magic === "XTC\0" ? "XTC" : magic === "XTCH" ? "XTCH" : (() => { throw new Error("Not a supported XTC/XTCH book."); })();
  const count = get16(view, 6), table = get64(view, 24), start = get64(view, 32), meta = get64(view, 16);
  if (!count || table < 56 || table + count * 16 > data.length || start < table + count * 16 || start > data.length) throw new Error("Invalid XTC page index.");
  const directionCode = data[8]!;
  if (directionCode > 2) throw new Error("Invalid XTC reading direction.");
  const direction = directionCode === 0 ? "LTR" : directionCode === 2 ? "TOP_TO_BOTTOM" : "RTL";
  let title = "", author = "", publisher = "", language = "", coverPage: number | null = null;
  let chapters: XtcBookChapter[] = [];
  const hasMetadata = (data[9]! & 1) !== 0;
  const hasChapters = (data[11]! & 1) !== 0;
  if (hasMetadata) {
    if (meta < 56 || meta + 256 > table || meta + 256 > data.length) throw new Error("Invalid XTC metadata range.");
    const field = (offset: number, length: number) => new TextDecoder("utf-8", { fatal: true })
      .decode(data.subarray(meta + offset, meta + offset + length)).split("\0", 1)[0]!.trim();
    title = field(0, 128); author = field(128, 64); publisher = field(192, 32); language = field(224, 16);
    const savedCoverPage = get16(view, meta + 244);
    if (savedCoverPage !== 0xffff) {
      if (savedCoverPage >= count) throw new Error("XTC cover page is outside the book.");
      coverPage = savedCoverPage;
    }
    const chapterCount = get16(view, meta + 246);
    if (hasChapters !== (chapterCount > 0)) throw new Error("XTC chapter flag does not match its metadata.");
    if (chapterCount) {
      const chapterOffset = get32(view, 48);
      if (chapterOffset !== meta + 256 || chapterOffset + chapterCount * 96 > table || chapterCount > count) {
        throw new Error("Invalid XTC chapter table.");
      }
      chapters = Array.from({ length: chapterCount }, (_, index) => {
        const at = chapterOffset + index * 96, firstPage = get16(view, at + 80), lastPage = get16(view, at + 82);
        if (firstPage < 1 || lastPage < firstPage || lastPage > count) throw new Error("XTC chapter refers outside the book.");
        return {
          name: new TextDecoder("utf-8", { fatal: true }).decode(data.subarray(at, at + 80)).split("\0", 1)[0]!.trim(),
          firstPage: firstPage - 1, lastPage: lastPage - 1,
        };
      });
    } else if (get32(view, 48) !== 0) throw new Error("XTC chapter offset is set without chapters.");
  } else if (hasChapters || get32(view, 48) !== 0) throw new Error("XTC chapter table has no metadata block.");
  let width = 0, height = 0;
  const thumbnails: XtcThumbnail[] = [];
  let priorEnd = start;
  for (let i = 0; i < count; i++) {
    const at = table + i * 16, pos = get64(view, at), len = get32(view, at + 8), w = get16(view, at + 12), h = get16(view, at + 14);
    if (i === 0) { width = w; height = h; }
    const expectedSize = format === "XTC" ? Math.ceil(w / 8) * h : 2 * w * Math.ceil(h / 8);
    if (!w || !h || w > MAX_DIMENSION || h > MAX_DIMENSION || w * h > MAX_PIXELS || pos < priorEnd || pos + len > data.length || len !== 22 + expectedSize) throw new Error("XTC page has unsafe bounds.");
    const header = new DataView(data.buffer, data.byteOffset + pos, 22);
    const head = new TextDecoder().decode(data.subarray(pos, pos + 4));
    if (head !== (format === "XTC" ? "XTG\0" : "XTH\0") || get16(header, 4) !== w || get16(header, 6) !== h || get32(header, 10) !== expectedSize) throw new Error("XTC page header is corrupt.");
    priorEnd = pos + len;
    if (i >= thumbnailLimit) continue;
    const scale = Math.min(1, 480 / w, 800 / h);
    const previewWidth = Math.max(1, Math.round(w * scale)), previewHeight = Math.max(1, Math.round(h * scale));
    const out = new Uint8Array(previewWidth * previewHeight);
    if (format === "XTC") {
      const rowBytes = Math.ceil(w / 8);
      for (let y = 0; y < previewHeight; y++) for (let x = 0; x < previewWidth; x++) {
        const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / previewWidth)), sy = Math.min(h - 1, Math.floor((y + 0.5) * h / previewHeight));
        out[y * previewWidth + x] = data[pos + 22 + sy * rowBytes + (sx >> 3)]! & (0x80 >>> (sx % 8)) ? 255 : 0;
      }
    } else {
      if (h % 8) throw new Error("XTCH page height is incompatible with the Nooir Hub format.");
      const bytesPerColumn = Math.ceil(h / 8), plane = w * bytesPerColumn, gray = [0, 85, 170, 255];
      for (let y = 0; y < previewHeight; y++) for (let x = 0; x < previewWidth; x++) {
        const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / previewWidth)), sy = Math.min(h - 1, Math.floor((y + 0.5) * h / previewHeight));
        const p = pos + 22 + (w - 1 - sx) * bytesPerColumn + (sy >> 3), mask = 0x80 >>> (sy % 8);
        const stored = ((data[p]! & mask) ? 2 : 0) | ((data[p + plane]! & mask) ? 1 : 0);
        out[y * previewWidth + x] = gray[grayMap.indexOf(stored as (typeof grayMap)[number])]!;
      }
    }
    thumbnails.push({ width: previewWidth, height: previewHeight, pixels: out });
  }
  return { format, pageCount: count, title, author, publisher, language, direction, coverPage, chapters, width, height, thumbnails };
}
