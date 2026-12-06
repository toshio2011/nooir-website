/** Synthetic, browser-side port of Hub's platform-independent PdfReflowLines helper. */
export type PdfReflowLine = { text: string; x: number; y: number; fontSize: number };
export type PdfReflowParagraph = { y: number; text: string };
export type PdfFigureBand = { top: number; bottom: number };

const abs = Math.abs;
const max = Math.max;

export function pdfReflowParagraphs(
  source: readonly PdfReflowLine[], pageWidth: number, pageHeight: number,
  figureBands: readonly PdfFigureBand[] = [],
): PdfReflowParagraph[] {
  if (!source.length) return [];
  const filtered = source.filter((line) => {
    const text = line.text.trim();
    return text.length > 0 && !(/^\d{1,5}$/.test(text) && line.y >= pageHeight * 0.84 &&
      line.x >= pageWidth * 0.33 && line.x <= pageWidth * 0.68);
  }).map((line) => ({ ...line }));
  if (!filtered.length) return [];

  const fontSizes = filtered.map((line) => line.fontSize).filter((size) => size > 0).sort((a, b) => a - b);
  const font = fontSizes.length ? fontSizes[Math.floor(fontSizes.length / 2)]! : 12;

  const dropCaps = filtered.filter((item) => item.fontSize > font * 1.8 && item.text.trim().length <= 3 &&
    /\p{L}/u.test(item.text) && item.x <= pageWidth * 0.46 && item.y <= pageHeight * 0.7)
    .sort((a, b) => a.y - b.y);
  for (const cap of dropCaps) {
    if (!filtered.some((item) => item.text === cap.text && item.x === cap.x && item.y === cap.y && item.fontSize === cap.fontSize)) continue;
    const top = cap.y - cap.fontSize;
    const targets = filtered.filter((item) => item !== cap && item.fontSize < cap.fontSize * 0.65 &&
      item.y >= top - font * 0.65 && item.y <= cap.y - cap.fontSize * 0.3 && item.x >= cap.x);
    targets.sort((a, b) => (abs(a.y - (top + font)) + abs(a.x - (cap.x + cap.fontSize * 0.6)) * 0.15) -
      (abs(b.y - (top + font)) + abs(b.x - (cap.x + cap.fontSize * 0.6)) * 0.15));
    const target = targets[0];
    if (target) {
      const index = filtered.indexOf(target);
      filtered[index] = { ...target, text: cap.text.trim() + target.text.trimStart() };
      const capIndex = filtered.findIndex((item) => item.text === cap.text && item.x === cap.x && item.y === cap.y && item.fontSize === cap.fontSize);
      if (capIndex >= 0) filtered.splice(capIndex, 1);
    }
  }

  const byPosition = filtered.sort((a, b) => a.y - b.y || a.x - b.x);
  const visualLines: PdfReflowLine[] = [];
  for (const item of byPosition) {
    const previous = visualLines.at(-1);
    if (previous && abs(previous.y - item.y) <= max(2.5, font * 0.17)) {
      const separator = previous.text.endsWith("-") || [",", ".", "!", "?"].some((mark) => item.text.startsWith(mark)) ? "" : " ";
      visualLines[visualLines.length - 1] = { ...previous, text: previous.text + separator + item.text.trim() };
    } else visualLines.push({ ...item, text: item.text.trim() });
  }
  if (visualLines.length === 1) return [{ y: visualLines[0]!.y, text: visualLines[0]!.text }];

  const gaps = visualLines.slice(1).map((line, index) => line.y - visualLines[index]!.y)
    .filter((gap) => gap > max(3, font * 0.4)).sort((a, b) => a - b);
  const typicalGap = gaps.length ? gaps[Math.floor(gaps.length / 2)]! : font * 1.5;
  const paragraphGap = max(typicalGap * 1.22, font * 1.25);

  const paragraphs: PdfReflowParagraph[] = [];
  let firstY = visualLines[0]!.y, previousY = firstY, buffer = "";
  const finish = () => {
    if (buffer) { paragraphs.push({ y: firstY, text: buffer.trim() }); buffer = ""; }
  };
  for (const line of visualLines) {
    const figureBetween = figureBands.some((band) => band.top >= previousY && band.bottom <= line.y && band.bottom > band.top);
    if (buffer && (line.y - previousY > paragraphGap || figureBetween)) finish();
    if (!buffer) firstY = line.y;
    else if (buffer.endsWith("\u00ad")) buffer = buffer.slice(0, -1);
    else if (!buffer.endsWith("-")) buffer += " ";
    buffer += line.text;
    previousY = line.y;
  }
  finish();
  return paragraphs;
}
