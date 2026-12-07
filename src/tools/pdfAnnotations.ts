export type PdfAnnotationAppearanceInfo = {
  annotationType?: unknown;
  hasAppearance?: unknown;
};

/**
 * Worker canvas rendering cannot draw PDF.js's separate DOM annotation layer.
 * Retain annotations with a PDF appearance stream and fail closed on visible
 * annotations that would otherwise disappear. Link annotations without an
 * appearance do not alter the printed page image.
 */
export function assertWorkerAnnotationsRenderable(
  annotations: readonly PdfAnnotationAppearanceInfo[],
  linkType: number,
  pageNumber: number,
): boolean {
  const visible = annotations.filter((annotation) => annotation.annotationType !== linkType || annotation.hasAppearance === true);
  const missingAppearance = visible.some((annotation) => annotation.hasAppearance !== true);
  if (missingAppearance) {
    throw new Error(`PDF page ${pageNumber} contains a visible annotation without a renderable appearance. Remove it or export annotated page images from a PDF reader before converting.`);
  }
  return visible.length > 0;
}
