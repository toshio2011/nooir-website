import { MAX_INPUT_BYTES, MAX_OUTPUT_PAGES } from "./conversionBounds";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { pdfJsTextItemsToHubLines } from "./pdfTextAdapter";
import { pdfReflowParagraphs, type PdfReflowParagraph } from "./pdfReflowLines";
import { assertWorkerAnnotationsRenderable } from "./pdfAnnotations";
import { extractPdfPlacedImages, type PdfPlacedImage } from "./pdfImageExtractor";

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
  /** Optional page image used when graphics/text must fall back to fixed-page preservation. */
  fallbackImage?: { bytes: Uint8Array; width: number; height: number };
  /** Small embedded images are interleaved with reflowable text in source reading order. */
  pictures: PdfPlacedImage[];
  vectorMarks: number;
  fallbackReason?: "artwork" | "annotations" | "short-or-scanned" | "text-extraction";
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
export async function openPdfTextLayoutStream(
  data: Uint8Array,
  options: { renderFallbackPages?: boolean } = {},
): Promise<PdfTextLayoutStream> {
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
      let totalPreservedImageBytes = 0;
      const operationNames = new Map<number, string>(Object.entries(pdfjs.OPS)
        .filter((entry): entry is [string, number] => typeof entry[1] === "number")
        .map(([name, value]) => [value, name]));
      try {
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
          const page = await document.getPage(pageNumber);
          try {
            const viewport = page.getViewport({ scale: 1 });
            const annotations = await page.getAnnotations({ intent: "display" });
            const hasVisibleAnnotations = assertWorkerAnnotationsRenderable(annotations, pdfjs.AnnotationType.LINK, pageNumber);
            const operators = await page.getOperatorList();
            const graphicsOperations = [...new Set(operators.fnArray
              .map((operator) => operationNames.get(operator) ?? "unknown")
              .filter((name) => /^(?:paint.*(?:Image|XObject)|constructPath|stroke|closeStroke|fill|eoFill|fillStroke|eoFillStroke|clip|eoClip|shadingFill|beginGroup|endGroup)$/i.test(name)))];
            const pageBox = page.view;
            const extracted = await extractPdfPlacedImages(
              page, operators.fnArray, operators.argsArray, pdfjs.OPS,
              { gray1: pdfjs.ImageKind.GRAYSCALE_1BPP, rgb24: pdfjs.ImageKind.RGB_24BPP, rgba32: pdfjs.ImageKind.RGBA_32BPP }, viewport,
              { width: Math.abs(pageBox[2]! - pageBox[0]!), height: Math.abs(pageBox[3]! - pageBox[1]!) },
            );
            const reader = page.streamTextContent({ includeMarkedContent: false }).getReader();
            const items: Array<{ str: string; transform: readonly number[]; height?: number }> = [];
            let textCharacters = 0, extractionFailed = false;
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                for (const item of value.items) {
                  if (!("str" in item) || typeof item.str !== "string" || !item.str) continue;
                  textCharacters += item.str.length;
                  if (totalCharacters + textCharacters > MAX_REFLOW_TEXT_CHARACTERS) {
                    throw new Error("PDF text exceeds the 1,000,000 character reflow-analysis limit.");
                  }
                  items.push({ str: item.str, transform: item.transform, height: item.height });
                }
              }
            } catch (error) {
              await reader.cancel(error).catch(() => undefined);
              if (error instanceof Error && /1,000,000 character/.test(error.message)) throw error;
              extractionFailed = true;
              items.length = 0;
              textCharacters = 0;
            } finally { reader.releaseLock(); }
            totalCharacters += textCharacters;
            if (totalCharacters > MAX_REFLOW_TEXT_CHARACTERS) throw new Error("PDF text exceeds the 1,000,000 character reflow-analysis limit.");
            const lines = pdfJsTextItemsToHubLines(items, viewport.height, viewport.transform);
            const paragraphs = pdfReflowParagraphs(lines, viewport.width, viewport.height,
              extracted.pictures.filter((picture) => picture.spansTextColumn).map(({ top, bottom }) => ({ top, bottom })));
            const opensSection = pdfPageOpensSection(lines);
            const paragraphCharacters = paragraphs.reduce((sum, paragraph) => sum + paragraph.text.length, 0);
            const fallbackReason = extractionFailed ? "text-extraction"
              : extracted.hadImageErrors || extracted.vectorMarks >= 12 || extracted.pictures.some((picture) => picture.coversPage) ? "artwork"
              : hasVisibleAnnotations ? "annotations"
                : paragraphCharacters < 45 ? "short-or-scanned" : undefined;
            let fallbackImage: PdfTextLayoutPage["fallbackImage"];
            if (options.renderFallbackPages && fallbackReason) {
              if (typeof OffscreenCanvas === "undefined") throw new Error("Mixed PDF reflow requires worker canvas support to preserve scanned or illustrated pages.");
              const scale = Math.min(2, 1600 / viewport.width, 2200 / viewport.height);
              const imageViewport = page.getViewport({ scale });
              const imageWidth = Math.max(1, Math.trunc(imageViewport.width));
              const imageHeight = Math.max(1, Math.trunc(imageViewport.height));
              if (imageWidth * imageHeight > 3_520_000) throw new Error(`PDF page ${pageNumber} exceeds the 3.52 megapixel mixed-page preservation limit.`);
              const canvas = new OffscreenCanvas(imageWidth, imageHeight);
              try {
                const context = canvas.getContext("2d", { alpha: false });
                if (!context) throw new Error("Browser PDF fallback canvas could not be created.");
                context.fillStyle = "white";
                context.fillRect(0, 0, imageWidth, imageHeight);
                await page.render({
                  canvas: null,
                  canvasContext: context as unknown as CanvasRenderingContext2D,
                  viewport: imageViewport,
                  background: "#ffffff",
                  annotationMode: pdfjs.AnnotationMode.ENABLE,
                }).promise;
                const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.88 })).arrayBuffer());
                if (!bytes.length || bytes.length > 12 * 1024 * 1024) throw new Error(`PDF page ${pageNumber} fallback image exceeds the 12 MiB page limit.`);
                totalPreservedImageBytes += bytes.byteLength;
                if (totalPreservedImageBytes > 32 * 1024 * 1024) throw new Error("PDF mixed-page images exceed the 32 MiB reflow-image limit.");
                fallbackImage = { bytes, width: imageWidth, height: imageHeight };
              } finally {
                canvas.width = 0;
                canvas.height = 0;
              }
            }
            const pictures = fallbackReason ? [] : extracted.pictures;
            totalPreservedImageBytes += pictures.reduce((sum, picture) => sum + picture.bytes.byteLength, 0);
            if (totalPreservedImageBytes > 32 * 1024 * 1024) throw new Error("PDF mixed-page images exceed the 32 MiB reflow-image limit.");
            yield { pageNumber, width: viewport.width, height: viewport.height, paragraphs, textCharacters, graphicsOperations,
              pictures, vectorMarks: extracted.vectorMarks,
              opensSection, fallbackImage, fallbackReason };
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
