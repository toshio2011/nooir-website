import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeAndroidCompatiblePng } from "./androidPngDecode";

const source = readFileSync(new URL("../../tests/fixtures/hub-alpha-source-v1.png", import.meta.url));
const expected = "59de8f05eb3f539cc9c4436a2b2b0643371c3e6111f25768a85e058c33bd0b75";

describe("Android API 35 PNG source decoding", () => {
  it("matches every channel in the synthetic alpha source reference", () => {
    const decoded = decodeAndroidCompatiblePng(new Uint8Array(source));
    expect(decoded).not.toBeNull();
    expect(decoded).toMatchObject({ width: 613, height: 1017 });
    expect(createHash("sha256").update(decoded!.rgba).digest("hex")).toBe(expected);
  });

  it("leaves unsupported PNG encodings and non-PNG inputs on the established browser decode path", () => {
    expect(decodeAndroidCompatiblePng(new Uint8Array([1, 2, 3]))).toBeNull();
    const rgb = new Uint8Array(source); rgb[25] = 2;
    expect(decodeAndroidCompatiblePng(rgb)).toBeNull();
  });

  it("rejects truncated eligible PNG structure", () => {
    expect(() => decodeAndroidCompatiblePng(new Uint8Array(source.subarray(0, 40)))).toThrow(/truncated|end marker|CRC/i);
  });
});
