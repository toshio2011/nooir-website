import { describe, expect, it } from "vitest";
import { clearJpegExifOrientation, clearJpegExifOrientationInPlace } from "./jpegOrientation";

const exifJpeg = (orientation: number, little = true) => {
  const tiff = little
    ? [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0]
    : [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0];
  const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, payload.length + 2, ...payload, 0xff, 0xda, 0, 2]);
};

describe("Android-compatible JPEG EXIF orientation", () => {
  it.each([2, 3, 4, 5, 6, 7, 8])("neutralizes EXIF orientation %i without changing compressed pixels", (orientation) => {
    const source = exifJpeg(orientation);
    const result = clearJpegExifOrientation(source);
    expect(result).not.toBe(source);
    expect(result).toHaveLength(source.length);
    const valueByte = 30;
    expect(result.slice(0, valueByte)).toEqual(source.slice(0, valueByte));
    expect(result[valueByte]).toBe(1);
    expect(result.slice(valueByte + 2)).toEqual(source.slice(valueByte + 2));
    expect(source[valueByte]).toBe(orientation);
  });
  it("handles big-endian TIFF and avoids copying untagged or malformed files", () => {
    const source = exifJpeg(6, false);
    expect(clearJpegExifOrientation(source)[31]).toBe(1);
    const plain = Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0, 2]);
    expect(clearJpegExifOrientation(plain)).toBe(plain);
    const truncated = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 80]);
    expect(clearJpegExifOrientation(truncated)).toBe(truncated);
  });
  it("normalizes the worker's private decode buffer in place", () => {
    const source = exifJpeg(8);
    expect(clearJpegExifOrientationInPlace(source)).toBe(true);
    expect(source[30]).toBe(1);
  });
});
