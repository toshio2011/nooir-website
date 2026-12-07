export type PdfPlacedImage = {
  bytes: Uint8Array;
  width: number;
  height: number;
  top: number;
  bottom: number;
  coversPage: boolean;
  spansTextColumn: boolean;
};

export type PdfImageExtraction = {
  pictures: PdfPlacedImage[];
  vectorMarks: number;
  hadImageErrors: boolean;
};

type PdfImageData = {
  width: number;
  height: number;
  kind?: number;
  data?: Uint8Array;
  bitmap?: CanvasImageSource;
};
type PdfOperatorPage = { objs: { has(id: string): boolean; get(id: string): unknown } };
type Matrix = [number, number, number, number, number, number];

const MAX_HUB_IMAGES_PER_PAGE = 30;
const MAX_WEB_SOURCE_PIXELS = 8_000_000;
const MAX_HUB_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_PAGE_IMAGE_BYTES = 32 * 1024 * 1024;

function multiply(left: Matrix, right: readonly number[]): Matrix {
  const [a, b, c, d, e, f] = left;
  const [g, h, i, j, k, l] = right;
  return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j,
    a * k + c * l + e, b * k + d * l + f];
}

function rgbPixelsToRgba(image: PdfImageData, imageKinds: { gray1: number; rgb24: number; rgba32: number }): Uint8ClampedArray<ArrayBuffer> | undefined {
  const { width, height, kind, data } = image;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || !data || width * height > MAX_WEB_SOURCE_PIXELS) return undefined;
  const pixels = width * height;
  if (kind === imageKinds.rgba32) {
    if (data.length !== pixels * 4 || !(data.buffer instanceof ArrayBuffer)) return undefined;
    return new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
  }
  const rgba = new Uint8ClampedArray(pixels * 4);
  if (kind === imageKinds.rgb24) {
    if (data.length !== pixels * 3) return undefined;
    for (let source = 0, target = 0; source < data.length; source += 3, target += 4) {
      rgba[target] = data[source]!; rgba[target + 1] = data[source + 1]!; rgba[target + 2] = data[source + 2]!; rgba[target + 3] = 255;
    }
    return rgba;
  }
  if (kind === imageKinds.gray1) {
    const stride = Math.ceil(width / 8);
    if (data.length !== stride * height) return undefined;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const bit = (data[y * stride + (x >> 3)]! >> (7 - (x & 7))) & 1;
      const gray = bit ? 255 : 0, target = (y * width + x) * 4;
      rgba[target] = gray; rgba[target + 1] = gray; rgba[target + 2] = gray; rgba[target + 3] = 255;
    }
    return rgba;
  }
  return undefined;
}

async function encodePdfImage(image: PdfImageData, imageKinds: { gray1: number; rgb24: number; rgba32: number }): Promise<{ bytes: Uint8Array; width: number; height: number } | undefined> {
  const { width, height } = image;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 32 || height <= 32 || width * height > MAX_WEB_SOURCE_PIXELS) return undefined;
  if (typeof OffscreenCanvas === "undefined") throw new Error("PDF image extraction needs browser worker canvas support.");
  const scale = Math.min(1, 1600 / width, 2200 / height);
  const outputWidth = Math.max(1, Math.trunc(width * scale));
  const outputHeight = Math.max(1, Math.trunc(height * scale));
  const sourceCanvas = new OffscreenCanvas(width, height);
  const outputCanvas = new OffscreenCanvas(outputWidth, outputHeight);
  try {
    const sourceContext = sourceCanvas.getContext("2d", { alpha: true });
    const outputContext = outputCanvas.getContext("2d", { alpha: false });
    if (!sourceContext || !outputContext) throw new Error("Browser could not allocate PDF image canvases.");
    if (image.bitmap) sourceContext.drawImage(image.bitmap, 0, 0, width, height);
    else {
      const rgba = rgbPixelsToRgba(image, imageKinds);
      if (!rgba) return undefined;
      sourceContext.putImageData(new ImageData(rgba, width, height), 0, 0);
    }
    outputContext.fillStyle = "white";
    outputContext.fillRect(0, 0, outputWidth, outputHeight);
    outputContext.imageSmoothingEnabled = true;
    outputContext.imageSmoothingQuality = "high";
    outputContext.drawImage(sourceCanvas, 0, 0, outputWidth, outputHeight);
    const blob = await outputCanvas.convertToBlob({ type: "image/jpeg", quality: 0.88 });
    if (blob.size <= 0 || blob.size > MAX_HUB_IMAGE_BYTES) return undefined;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: outputWidth, height: outputHeight };
  } finally {
    sourceCanvas.width = 0; sourceCanvas.height = 0;
    outputCanvas.width = 0; outputCanvas.height = 0;
  }
}

function placedBounds(matrix: Matrix, viewport: readonly number[]): { top: number; bottom: number } {
  const [va, vb, vc, vd, ve, vf] = viewport;
  const points = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => {
    const px = matrix[0] * x! + matrix[2] * y! + matrix[4];
    const py = matrix[1] * x! + matrix[3] * y! + matrix[5];
    return [va! * px + vc! * py + ve!, vb! * px + vd! * py + vf!];
  });
  const ys = points.map((point) => point[1]!);
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
}

function rectangleVerbCount(path: readonly number[], start: number): number | undefined {
  // PDF.js expands `re` to move, three line segments, close. Recognize its
  // axis-aligned rectangle form to preserve Hub's one-mark count for `re`.
  if (path[start] !== 0 || path[start + 3] !== 1 || path[start + 6] !== 1 || path[start + 9] !== 1 || path[start + 12] !== 4) return undefined;
  const points = [[path[start + 1]!, path[start + 2]!], [path[start + 4]!, path[start + 5]!],
    [path[start + 7]!, path[start + 8]!], [path[start + 10]!, path[start + 11]!]];
  return new Set(points.map(([x]) => x)).size === 2 && new Set(points.map(([, y]) => y)).size === 2 ? 13 : undefined;
}

function vectorMarkCount(args: unknown, ops: Record<string, number>): number {
  if (!Array.isArray(args) || !Array.isArray(args[1])) return 0;
  let count = [ops.stroke, ops.closeStroke, ops.fill, ops.fillStroke, ops.closeFillStroke].includes(args[0] as number) ? 1 : 0;
  for (const segment of Array.from(args[1] as ArrayLike<unknown>)) {
    if (!ArrayBuffer.isView(segment) && !Array.isArray(segment)) continue;
    const path = Array.from(segment as ArrayLike<number>);
    for (let cursor = 0; cursor < path.length;) {
      const rectangleLength = rectangleVerbCount(path, cursor);
      if (rectangleLength !== undefined) { count++; cursor += rectangleLength; continue; }
      const verb = path[cursor++]!;
      if (verb === 0 || verb === 1) { count++; cursor += 2; }
      else if (verb === 2) { count++; cursor += 6; }
      else if (verb === 3) { count++; cursor += 4; }
      else if (verb === 4) { /* closepath isn't counted by Hub */ }
      else break;
    }
  }
  return count;
}

/** Extract small PDF image XObjects using Hub's size, placement, and fallback rules. */
export async function extractPdfPlacedImages(
  page: PdfOperatorPage,
  fnArray: readonly number[],
  argsArray: readonly unknown[],
  ops: Record<string, number>,
  imageKinds: { gray1: number; rgb24: number; rgba32: number },
  viewport: { width: number; height: number; transform: readonly number[] },
  pageBox: { width: number; height: number },
): Promise<PdfImageExtraction> {
  const pictures: PdfPlacedImage[] = [];
  let vectorMarks = 0, hadImageErrors = false, totalImageBytes = 0;
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  const vectorOps = new Set([
    ops.moveTo, ops.lineTo, ops.rectangle, ops.curveTo, ops.curveTo2, ops.curveTo3,
    ops.stroke, ops.closeStroke, ops.fill, ops.fillStroke, ops.closeFillStroke, ops.rawFillPath,
  ]);
  const unmodeledImageContextOps = new Set([ops.clip, ops.eoClip, ops.beginGroup, ops.endGroup, ops.shadingFill, ops.setGState]);
  let hasUnmodeledImageContext = false;

  for (let index = 0; index < fnArray.length; index++) {
    const fn = fnArray[index]!;
    const args = argsArray[index];
    if (unmodeledImageContextOps.has(fn)) hasUnmodeledImageContext = true;
    if (fn === ops.save) stack.push([...ctm] as Matrix);
    else if (fn === ops.restore) ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
    else if (fn === ops.transform) {
      if (Array.isArray(args) && args.length >= 6 && args.slice(0, 6).every(Number.isFinite)) ctm = multiply(ctm, args as Matrix);
      else hadImageErrors = true;
    } else if (fn === ops.constructPath) {
      vectorMarks += vectorMarkCount(args, ops);
    } else if (vectorOps.has(fn)) vectorMarks++;

    let raw: unknown;
    if (fn === ops.paintImageXObject) {
      const id = Array.isArray(args) && typeof args[0] === "string" ? args[0] : undefined;
      if (!id || !page.objs.has(id)) { hadImageErrors = true; continue; }
      raw = page.objs.get(id);
    } else if (fn === ops.paintInlineImageXObject) {
      raw = Array.isArray(args) ? args[0] : undefined;
    } else if ([ops.paintImageMaskXObject, ops.paintImageMaskXObjectGroup,
      ops.paintInlineImageXObjectGroup, ops.paintImageXObjectRepeat,
      ops.paintImageMaskXObjectRepeat, ops.paintSolidColorImageMask].includes(fn)) {
      hadImageErrors = true;
      continue;
    }
    if (raw === undefined) continue;
    if (pictures.length >= MAX_HUB_IMAGES_PER_PAGE) { hadImageErrors = true; continue; }
    const image = raw as PdfImageData;
    if (!Number.isSafeInteger(image.width) || !Number.isSafeInteger(image.height) || image.width * image.height > 25_000_000) {
      hadImageErrors = true;
      continue;
    }
    if (image.width <= 32 || image.height <= 32) continue;
    const encoded = await encodePdfImage(image, imageKinds);
    if (!encoded) { hadImageErrors = true; continue; }
    totalImageBytes += encoded.bytes.byteLength;
    if (totalImageBytes > MAX_PAGE_IMAGE_BYTES) {
      hadImageErrors = true;
      pictures.length = 0;
      break;
    }
    const { top, bottom } = placedBounds(ctm, viewport.transform);
    if (!Number.isFinite(top) || !Number.isFinite(bottom)) { hadImageErrors = true; continue; }
    pictures.push({
      ...encoded,
      top: Math.max(0, top), bottom: Math.min(viewport.height, bottom),
      coversPage: Math.abs(ctm[0]) > pageBox.width * 0.75 && Math.abs(ctm[3]) > pageBox.height * 0.75,
      spansTextColumn: Math.abs(ctm[0]) >= pageBox.width * 0.28,
    });
  }
  if (pictures.length && hasUnmodeledImageContext) hadImageErrors = true;
  if (hadImageErrors) pictures.length = 0;
  return { pictures, vectorMarks, hadImageErrors };
}
