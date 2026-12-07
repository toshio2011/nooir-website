import { describe, expect, it } from "vitest";
import { assertWorkerAnnotationsRenderable } from "./pdfAnnotations";

describe("PDF annotations in worker canvas exports", () => {
  it("allows annotation appearances and reports that the page needs image fallback", () => {
    expect(assertWorkerAnnotationsRenderable([
      { annotationType: 9, hasAppearance: true },
    ], 2, 4)).toBe(true);
  });

  it("does not rasterize link annotations without visible appearances", () => {
    expect(assertWorkerAnnotationsRenderable([
      { annotationType: 2, hasAppearance: false },
    ], 2, 2)).toBe(false);
  });

  it.each([
    { annotationType: 9, hasAppearance: false },
    { annotationType: undefined, hasAppearance: undefined },
  ])("fails closed when visible annotation appearance is missing", (annotation) => {
    expect(() => assertWorkerAnnotationsRenderable([annotation], 2, 7))
      .toThrow(/PDF page 7 contains a visible annotation without a renderable appearance/);
  });
});
