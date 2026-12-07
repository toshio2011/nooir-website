import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { assertOutputBounds, MAX_EXPANDED_BYTES } from "./conversionBounds";
import { assertWorkerAnnotationsRenderable } from "./pdfAnnotations";

export type PdfPageStream = {
  pageCount: number;
  metadata: { title?: string; author?: string };
  pages: AsyncGenerator<[string, Uint8Array]>;
};

/** Opens a PDF lazily so rendered page images can flow through conversion one at a time. */
export async function openPdfPageStream(
  data: Uint8Array,
  size: { width: number; height: number },
  onProgress: (value: number, message: string) => void,
): Promise<PdfPageStream> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loading = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    enableXfa: false,
    maxImageSize: 16_000_000,
    stopAtErrors: true,
  });
  try {
    const document = await loading.promise;
    assertOutputBounds(document.numPages, size.width, size.height);
    const pdfInfo = (await document.getMetadata()).info as { Title?: unknown; Author?: unknown };
    const metadata: PdfPageStream["metadata"] = {};
    if (typeof pdfInfo.Title === "string" && pdfInfo.Title.trim()) metadata.title = pdfInfo.Title.trim().slice(0, 512);
    if (typeof pdfInfo.Author === "string" && pdfInfo.Author.trim()) metadata.author = pdfInfo.Author.trim().slice(0, 512);
    if (typeof OffscreenCanvas === "undefined") throw new Error("PDF conversion requires a browser with worker canvas support.");

    const pages = (async function* (): AsyncGenerator<[string, Uint8Array]> {
      let encodedBytes = 0;
      try {
        for (let index = 1; index <= document.numPages; index++) {
          const page = await document.getPage(index);
          let canvas: OffscreenCanvas | undefined;
          let png: Uint8Array;
          try {
            const original = page.getViewport({ scale: 1 });
            const annotations = await page.getAnnotations({ intent: "display" });
            assertWorkerAnnotationsRenderable(annotations, pdfjs.AnnotationType.LINK, index);
            const scale = Math.min(size.width / original.width, size.height / original.height);
            const viewport = page.getViewport({ scale });
            canvas = new OffscreenCanvas(size.width, size.height);
            const context = canvas.getContext("2d", { alpha: false });
            if (!context) throw new Error("Browser PDF canvas could not be created.");
            context.fillStyle = "white";
            context.fillRect(0, 0, size.width, size.height);
            const left = (size.width - viewport.width) / 2;
            const top = (size.height - viewport.height) / 2;
            await page.render({
              canvas: null,
              canvasContext: context as unknown as CanvasRenderingContext2D,
              viewport,
              transform: [1, 0, 0, 1, left, top],
              background: "#ffffff",
              annotationMode: pdfjs.AnnotationMode.ENABLE,
            }).promise;
            png = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
            encodedBytes += png.length;
            if (encodedBytes > MAX_EXPANDED_BYTES) throw new Error("Rendered PDF pages exceed the 256 MiB temporary-data limit.");
          } finally {
            page.cleanup();
            if (canvas) { canvas.width = 0; canvas.height = 0; }
          }
          onProgress(index / document.numPages, `Rendered PDF page ${index} of ${document.numPages}`);
          yield [`page-${String(index).padStart(4, "0")}.png`, png];
        }
      } catch (error) {
        if (error instanceof Error && /PDF|page|canvas|megapixel|MiB|300/.test(error.message)) throw error;
        throw new Error("PDF could not be rendered. Check that it is not damaged, password-protected, or using unsupported interactive content.");
      } finally {
        await loading.destroy();
      }
    })();

    return { pageCount: document.numPages, metadata, pages };
  } catch (error) {
    await loading.destroy();
    if (error instanceof Error && /PDF|page|canvas|megapixel|MiB|300/.test(error.message)) throw error;
    throw new Error("PDF could not be rendered. Check that it is not damaged, password-protected, or using unsupported interactive content.");
  }
}

/** Kept for archive outputs that must collect all members before ZIP packaging. */
export async function renderPdfPages(
  data: Uint8Array,
  size: { width: number; height: number },
  onProgress: (value: number, message: string) => void,
): Promise<Record<string, Uint8Array>> {
  const stream = await openPdfPageStream(data, size, onProgress);
  const pages: Record<string, Uint8Array> = {};
  for await (const [name, bytes] of stream.pages) pages[name] = bytes;
  return pages;
}
