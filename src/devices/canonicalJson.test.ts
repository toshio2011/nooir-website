import { describe, expect, it } from "vitest";
import { canonicalJson, parseJsonNoDuplicateKeys } from "./canonicalJson";

describe("canonical JSON", () => {
  it("sorts object keys recursively while preserving array order", () => {
    expect(canonicalJson({ z: 1, nested: { b: 2, a: 3 }, list: ["b", "a"] }))
      .toBe('{"list":["b","a"],"nested":{"a":3,"b":2},"z":1}');
  });

  it("uses JSON number and string encoding and treats negative zero canonically", () => {
    expect(canonicalJson({ z: -0, a: "line\nquote\"" })).toBe('{"a":"line\\nquote\\\"","z":0}');
  });

  it("rejects values that cannot be represented as deterministic JSON", () => {
    expect(() => canonicalJson({ value: Number.NaN })).toThrow(/non-finite/);
    expect(() => canonicalJson({ value: undefined })).toThrow(/JSON values/);
    expect(() => canonicalJson([, 1])).toThrow(/sparse/);
    expect(() => canonicalJson(new Date())).toThrow(/non-plain/);
    const cyclic: Record<string, unknown> = {}; cyclic.self = cyclic;
    expect(() => canonicalJson(cyclic)).toThrow(/circular/);
  });

  it("rejects accessors and symbol-keyed data rather than omitting them from an idempotency digest", () => {
    const accessor = Object.defineProperty({}, "secret", { enumerable: true, get: () => "changed" });
    expect(() => canonicalJson(accessor)).toThrow(/accessor/);
    expect(() => canonicalJson({ [Symbol("hidden")]: 1 })).toThrow(/symbol/);
    const customized = [1] as number[] & { hidden?: number }; customized.hidden = 2;
    expect(() => canonicalJson(customized)).toThrow(/extra array properties/);
  });

  it("rejects repeated JSON member names, including escaped-equivalent names", () => {
    expect(() => parseJsonNoDuplicateKeys('{"outer":{"id":1,"\\u0069d":2}}')).toThrow(/repeats/);
    expect(parseJsonNoDuplicateKeys('{"items":[{"id":1},{"id":2}]}')).toEqual({ items: [{ id: 1 }, { id: 2 }] });
  });

  it("rejects malformed Unicode so independent signers cannot hash different encodings", () => {
    expect(() => canonicalJson("\ud800")).toThrow(/unpaired Unicode/);
    expect(() => parseJsonNoDuplicateKeys('{"label":"\\ud800"}')).toThrow(/unpaired Unicode/);
    expect(canonicalJson("Nooir 📖")).toBe('"Nooir 📖"');
  });
});
