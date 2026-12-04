import { describe, expect, it } from "vitest";
import { encodeXtcPage, inspectXtcBook, quantizeGray, writeXtcBook } from "./xtc";

describe("Nooir Hub XTC and XTCH compatibility", () => {
  it("matches the Hub XTC 1-bit MSB-first golden page", () => {
    const page = { width: 8, height: 1, levels: Uint8Array.from([1, 0, 0, 0, 0, 0, 0, 1]) };
    const encoded = encodeXtcPage(page, "XTC");
    expect([...encoded]).toEqual([
      0x58, 0x54, 0x47, 0, 8, 0, 1, 0, 0, 0, 1, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0x81,
    ]);
  });

  it("matches the Hub XTCH plane order and gray-map golden page", () => {
    const page = { width: 1, height: 8, levels: Uint8Array.from([0, 1, 2, 3, 0, 1, 2, 3]) };
    const encoded = encodeXtcPage(page, "XTCH");
    expect([...encoded]).toEqual([
      0x58, 0x54, 0x48, 0, 1, 0, 8, 0, 0, 0, 2, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0xaa, 0xcc,
    ]);
  });

  it("matches the Hub Floyd–Steinberg diffusion vector", () => {
    const input = Uint8Array.from([0, 64, 128, 192, 255]);
    expect([...quantizeGray(5, 1, input, 1, "FLOYD_STEINBERG").levels]).toEqual([0, 0, 1, 1, 1]);
    expect([...quantizeGray(5, 1, input, 2, "THRESHOLD").levels]).toEqual([0, 1, 2, 2, 3]);
  });

  it("writes a stable XTC book golden structure and inspects its actual bytes", () => {
    const bytes = writeXtcBook("XTC", [{ width: 8, height: 8, levels: new Uint8Array(64) }], "Golden", 0);
    expect(bytes.byteLength).toBe(358);
    expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("XTC\0");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getUint16(6, true)).toBe(1);
    expect(view.getBigUint64(24, true)).toBe(312n);
    expect(view.getBigUint64(32, true)).toBe(328n);
    expect(new TextDecoder().decode(bytes.subarray(56, 62))).toBe("Golden");
    expect(view.getUint32(312 + 8, true)).toBe(30);
    expect(new TextDecoder().decode(bytes.subarray(328, 332))).toBe("XTG\0");
    expect([...bytes.subarray(350)]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    const inspection = inspectXtcBook(bytes);
    expect(inspection).toMatchObject({ format: "XTC", pageCount: 1, title: "Golden", width: 8, height: 8 });
    expect([...inspection.thumbnails[0]!.pixels]).toEqual(new Array(64).fill(0));
  });

  it("round trips gray levels through finished XTCH bytes", () => {
    const input = Uint8Array.from({ length: 8 * 8 }, (_, i) => Math.floor(i / 8) % 4);
    const output = writeXtcBook("XTCH", [{ width: 8, height: 8, levels: input }], "Gray", 0);
    const preview = inspectXtcBook(output).thumbnails[0]!;
    expect(preview.width).toBe(8);
    expect([...preview.pixels.slice(0, 8)]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect([...preview.pixels.slice(8, 16)]).toEqual([85, 85, 85, 85, 85, 85, 85, 85]);
  });

  it("rejects unsafe XTCH heights, unsupported pixel levels and corrupt page data", () => {
    expect(() => encodeXtcPage({ width: 8, height: 7, levels: new Uint8Array(56) }, "XTCH")).toThrow(/divisible by 8/);
    expect(() => encodeXtcPage({ width: 8, height: 8, levels: new Uint8Array(64).fill(2) }, "XTC")).toThrow(/outside 0..1/);
    const bytes = writeXtcBook("XTC", [{ width: 8, height: 8, levels: new Uint8Array(64) }], "Bad", 0);
    bytes[328] = 0;
    expect(() => inspectXtcBook(bytes)).toThrow(/header is corrupt/);
  });
});
