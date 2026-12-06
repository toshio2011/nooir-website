import type { PdfReflowLine } from "./pdfReflowLines";

export type PdfJsTextItemLike = {
  str: string;
  transform: readonly number[];
  height?: number;
};

/** Convert PDF.js's unrotated PDF-space text matrices to Hub's top-origin line coordinates. */
export function pdfJsTextItemsToHubLines(items: readonly PdfJsTextItemLike[], pageHeight: number): PdfReflowLine[] {
  if (!Number.isFinite(pageHeight) || pageHeight <= 0) throw new Error("PDF page height is invalid.");
  const lines: PdfReflowLine[] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    if (item.transform.length < 6 || !item.transform.slice(0, 6).every(Number.isFinite)) continue;
    const [a, b, , , x, baseline] = item.transform;
    const fontSize = Math.hypot(a!, b!) || Math.abs(item.height ?? 0);
    if (!Number.isFinite(fontSize) || fontSize <= 0) continue;
    lines.push({ text: item.str, x: x!, y: pageHeight - baseline!, fontSize });
  }
  return lines;
}
