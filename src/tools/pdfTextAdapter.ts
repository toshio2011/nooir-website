import type { PdfReflowLine } from "./pdfReflowLines";

export type PdfJsTextItemLike = {
  str: string;
  transform: readonly number[];
  height?: number;
};

/** Convert PDF.js text baselines into the same top-origin viewport used to render the PDF page. */
export function pdfJsTextItemsToHubLines(
  items: readonly PdfJsTextItemLike[],
  pageHeight: number,
  viewportTransform: readonly number[] = [1, 0, 0, -1, 0, pageHeight],
): PdfReflowLine[] {
  if (!Number.isFinite(pageHeight) || pageHeight <= 0 || viewportTransform.length < 6 ||
      !viewportTransform.slice(0, 6).every(Number.isFinite)) throw new Error("PDF page viewport is invalid.");
  const lines: PdfReflowLine[] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    if (item.transform.length < 6 || !item.transform.slice(0, 6).every(Number.isFinite)) continue;
    const [a, b, , , x, baseline] = item.transform;
    const fontSize = Math.hypot(a!, b!) || Math.abs(item.height ?? 0);
    if (!Number.isFinite(fontSize) || fontSize <= 0) continue;
    const [vx, vy, vw, vh, tx, ty] = viewportTransform;
    // PDF.js's viewport transform incorporates page rotation, crop-box offsets,
    // and UserUnit. Transform text baselines through it so reflow order follows
    // the same visible page geometry used by the fallback renderer.
    const xViewport = vx! * x! + vw! * baseline! + tx!;
    const yViewport = vy! * x! + vh! * baseline! + ty!;
    if (!Number.isFinite(xViewport) || !Number.isFinite(yViewport)) continue;
    lines.push({ text: item.str, x: xViewport, y: yViewport, fontSize });
  }
  return lines;
}
