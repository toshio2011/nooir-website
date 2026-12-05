import { describe, expect, it } from "vitest";
import { identifyLayout, parsePartitionTable, referenceLayouts, verifySelectedDevice, type ReferenceLayout } from "./partition";

const FLASH_SIZE = 0x1000000;

function tableFor(layout: ReferenceLayout): Uint8Array {
  const bytes = new Uint8Array(4096), view = new DataView(bytes.buffer);
  layout.entries.forEach(({ type, subtype, offset, size, label }, i) => {
    const at = i * 32;
    view.setUint16(at, 0x50aa, true);
    bytes[at + 2] = type;
    bytes[at + 3] = subtype;
    view.setUint32(at + 4, offset, true);
    view.setUint32(at + 8, size, true);
    bytes.set(new TextEncoder().encode(label), at + 12);
  });
  view.setUint16(layout.entries.length * 32, 0xffff, true);
  return bytes;
}

describe("read-only ESP partition profiles", () => {
  it.each(referenceLayouts.map((layout) => [layout.id, layout] as const))(
    "matches the complete synthetic %s table only to its declared device(s)",
    (_id, layout) => {
      const partitions = parsePartitionTable(tableFor(layout), FLASH_SIZE);
      expect(identifyLayout(partitions)).toBe(layout.id);
      for (const profile of referenceLayouts) {
        for (const device of profile.compatibleDevices) {
          const chipName = device === "x3" || device === "x4" ? "ESP32-C3" : "ESP32-S3";
          expect(verifySelectedDevice({ chipName, layout: layout.id }, device)).toBe(layout.compatibleDevices.includes(device));
        }
      }
    },
  );

  it("keeps X4 Classic and other unprofiled devices unknown despite a matching chip family", () => {
    const picco = parsePartitionTable(tableFor(referenceLayouts.find((item) => item.id === "picco-stock")!), FLASH_SIZE);
    expect(identifyLayout(picco)).toBe("picco-stock");
    expect(verifySelectedDevice({ chipName: "ESP32-S3", layout: "picco-stock" }, "x4classic")).toBe(false);
    expect(verifySelectedDevice({ chipName: "ESP32-S3", layout: "picco-stock" }, "x4pro")).toBe(false);
  });

  it("requires a detected positive flash size and rejects partitions outside it", () => {
    const table = tableFor(referenceLayouts.find((item) => item.id === "x4-crosspoint")!);
    expect(() => parsePartitionTable(table, 0)).toThrow(/flash size/i);
    expect(() => parsePartitionTable(table, 0x800000)).toThrow(/outside detected flash bounds/i);
  });

  it("fails closed for changed, overlapping or incomplete partition tables", () => {
    const changedLabel = tableFor(referenceLayouts.find((item) => item.id === "x4-crosspoint")!);
    changedLabel[12] = "z".charCodeAt(0);
    expect(identifyLayout(parsePartitionTable(changedLabel, FLASH_SIZE))).toBe("unknown");

    const overlap = tableFor(referenceLayouts.find((item) => item.id === "x4-crosspoint")!);
    new DataView(overlap.buffer).setUint32(4, 0x10000, true);
    expect(() => parsePartitionTable(overlap, FLASH_SIZE)).toThrow(/overlapping/);
    expect(() => parsePartitionTable(new Uint8Array(32), FLASH_SIZE)).toThrow(/entry marker/);
  });
});
