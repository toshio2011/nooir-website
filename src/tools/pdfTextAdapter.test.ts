import { describe, expect, it } from "vitest";
import { pdfJsTextItemsToHubLines } from "./pdfTextAdapter";

const item = (str: string, x: number, baseline: number, font = 12) => ({
  str, transform: [font, 0, 0, font, x, baseline], height: font,
});

describe("PDF.js viewport text coordinates", () => {
  it("preserves the unrotated top-origin behavior", () => {
    expect(pdfJsTextItemsToHubLines([item("one", 20, 80)], 100)).toEqual([
      { text: "one", x: 20, y: 20, fontSize: 12 },
    ]);
  });

  it("orders baselines in the actual rotated viewport", () => {
    // 90-degree viewport transform: x' = y, y' = x.
    const lines = pdfJsTextItemsToHubLines([
      item("lower", 40, 15), item("upper", 10, 75),
    ], 100, [0, 1, 1, 0, 0, 0]);
    expect(lines.map(({ text, x, y }) => [text, x, y])).toEqual([
      ["lower", 15, 40], ["upper", 75, 10],
    ]);
  });

  it("honors crop-box offsets embedded in PDF.js viewport transforms", () => {
    const lines = pdfJsTextItemsToHubLines([item("cropped", 30, 55)], 140, [1, 0, 0, -1, -20, 110]);
    expect(lines).toEqual([{ text: "cropped", x: 10, y: 55, fontSize: 12 }]);
  });

  it("rejects invalid viewport transforms instead of producing unsafe ordering", () => {
    expect(() => pdfJsTextItemsToHubLines([item("line", 1, 2)], 100, [1, 0, 0, -1, 0, Number.NaN]))
      .toThrow(/PDF page viewport is invalid/);
  });
});
