import { MAX_INPUT_BYTES, MAX_OUTPUT_PAGES } from "./conversionBounds";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { pdfJsTextItemsToHubLines } from "./pdfTextAdapter";
import { pdfReflowParagraphs, type PdfReflowParagraph } from "./pdfReflowLines";

export type PdfTextLayoutPage = {
  pageNumber: number;
  width: number;
  height: number;
  paragraphs: PdfReflowParagraph[];
  textCharacters: number;
  /** Names of PDF.js paint operators. Non-text pages must not silently lose artwork. */
  graphicsOperations: string[];
  /** Hub starts a new reflow section when a decorative drop-cap opener appears. */
  opensSection: boolean;
};
export type PdfTextLayoutStream = {
  pageCount: number;
  metadata: { title?: string; author?: string };
  pages: AsyncGenerator<PdfTextLayoutPage>;
};

/** Mirrors `NooirPdfToEpub`'s section-opening signal for decorative drop caps. */
export function pdfPageOpensSection(lines: readonly { text: string; fontSize: number }[]): boolean {
  const bodySizes = lines.filter((line) => line.text.length > 3).map((line) => line.fontSize).sort((a, b) => a - b);
  const typicalFont = bodySizes[Math.floor(bodySizes.length / 2)] ?? 12;
  return lines.some((line) => line.fontSize > typicalFont * 2.3 &&
    line.text.replace(/^[“‘"]+/, "").length === 1 && /\p{Lu}$/u.test(line.text));
}

const MAX_REFLOW_TEXT_CHARACTERS = 1_000_000;

/**
 * Extract positioned PDF text through PDF.js, then apply Hub's exact paragraph
 * helper and expose safe section-boundary/paint information to the EPUB writer.
 */
export async function openPdfTextLayoutStream(data: Uint8Array): Promise<PdfTextLayoutStream> {
  if (data.byteLength === 0 || data.byteLength > MAX_INPUT_BYTES) throw new Error("PDF text analysis input is outside the 128 MiB limit.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // The production converter runs inside a browser Worker and needs Vite's
  // bundled worker URL. Node-based golden tests use PDF.js's built-in worker.
  if (typeof WorkerGlobalScope !== "undefined") pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loading = pdfjs.getDocument({ data, useSystemFonts: true, enableXfa: false, stopAtErrors: true });
  try {
    const document = await loading.promise;
    if (document.numPages < 1 || document.numPages > MAX_OUTPUT_PAGES) throw new Error("PDF text analysis accepts 1–300 pages.");
    const info = (await document.getMetadata()).info as { Title?: unknown; Author?: unknown };
    const metadata: PdfTextLayoutStream["metadata"] = {};
    if (typeof info.Title === "string" && info.Title.trim()) metadata.title = info.Title.trim().slice(0, 512);
    if (typeof info.Author === "string" && info.Author.trim()) metadata.author = info.Author.trim().slice(0, 512);

    const pages = (async function* (): AsyncGenerator<PdfTextLayoutPage> {
      let totalCharacters = 0;
      const operationNames = new Map<number, string>(Object.entries(pdfjs.OPS)
        .filter((entry): entry is [string, number] => typeof entry[1] === "number")
        .map(([name, value]) => [value, name]));
      try {
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
          const page = await document.getPage(pageNumber);
          try {
            const viewport = page.getViewport({ scale: 1 });
            const operators = await page.getOperatorList();
            const graphicsOperations = [...new Set(operators.fnArray
              .map((operator) => operationNames.get(operator) ?? "unknown")
              .filter((name) => /^(?:paint.*(?:Image|XObject)|constructPath|stroke|closeStroke|fill|eoFill|fillStroke|eoFillStroke|clip|eoClip|shadingFill|beginGroup|endGroup)$/i.test(name)))];
            const reader = page.streamTextContent({ includeMarkedContent: false }).getReader();
            const items: Array<{ str: string; transform: readonly number[]; height?: number }> = [];
            let textCharacters = 0;
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                for (const item of value.items) {
                  if (!("str" in item) || typeof item.str !== "string" || !item.str) continue;
                  textCharacters += item.str.length;
                  totalCharacters += item.str.length;
                  if (totalCharacters > MAX_REFLOW_TEXT_CHARACTERS) throw new Error("PDF text exceeds the 1,000,000 character reflow-analysis limit.");
                  items.push({ str: item.str, transform: item.transform, height: item.height });
                }
              }
            } catch (error) {
              await reader.cancel(error).catch(() => undefined);
              throw error;
            } finally { reader.releaseLock(); }
            const lines = pdfJsTextItemsToHubLines(items, viewport.height);
            const paragraphs = pdfReflowParagraphs(lines, viewport.width, viewport.height);
            const opensSection = pdfPageOpensSection(lines);
            yield { pageNumber, width: viewport.width, height: viewport.height, paragraphs, textCharacters, graphicsOperations, opensSection };
          } finally {
            page.cleanup();
          }
        }
      } finally { await loading.destroy(); }
    })();
    return { pageCount: document.numPages, metadata, pages };
  } catch (error) {
    await loading.destroy();
    throw error;
  }
}
