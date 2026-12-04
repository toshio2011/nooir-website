import { describe, expect, it } from "vitest";
import { identifyLayout, parsePartitionTable, verifySelectedDevice } from "./partition";

function x4Table(): Uint8Array {
  const bytes = new Uint8Array(4096), view = new DataView(bytes.buffer);
  const entries = [
    [1, 2, 0x9000, 0x5000, "nvs"], [1, 0, 0xe000, 0x2000, "otadata"],
    [0, 0x10, 0x10000, 0x640000, "app0"], [0, 0x11, 0x650000, 0x640000, "app1"],
    [1, 0x82, 0xc90000, 0x360000, "spiffs"], [1, 3, 0xff0000, 0x10000, "coredump"],
  ] as const;
  entries.forEach(([type, subtype, offset, size, label], i) => {
    const at = i * 32; view.setUint16(at, 0x50aa, true); bytes[at + 2] = type; bytes[at + 3] = subtype;
    view.setUint32(at + 4, offset, true); view.setUint32(at + 8, size, true);
    bytes.set(new TextEncoder().encode(label), at + 12);
  });
  view.setUint16(entries.length * 32, 0xffff, true);
  return bytes;
}

describe("read-only ESP partition profiles", () => {
  it("recognizes the exact X4 CrossPoint partition contract", () => {
    const partitions = parsePartitionTable(x4Table());
    expect(identifyLayout(partitions)).toBe("x4-crosspoint");
    expect(verifySelectedDevice({ chipName: "ESP32-C3", layout: "x4-crosspoint" }, "x4")).toBe(true);
    expect(verifySelectedDevice({ chipName: "ESP32-C3", layout: "x4-crosspoint" }, "x3")).toBe(false);
  });
  it("fails closed when any partition boundary is unknown or overlapping", () => {
    const bytes = x4Table(); new DataView(bytes.buffer).setUint32(5 * 32 + 4, 0xff1000, true); new DataView(bytes.buffer).setUint32(5 * 32 + 8, 0xe000, true);
    const partitions = parsePartitionTable(bytes);
    expect(identifyLayout(partitions)).toBe("unknown");
    const overlap = x4Table(); new DataView(overlap.buffer).setUint32(4, 0x10000, true);
    expect(() => parsePartitionTable(overlap)).toThrow(/overlapping/);
  });
  it("rejects an incomplete table", () => {
    expect(() => parsePartitionTable(new Uint8Array(32))).toThrow(/entry marker/);
  });
});
