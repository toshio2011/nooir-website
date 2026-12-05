import type { DeviceId } from "../deviceCatalog";

export type Partition = {
  type: number;
  subtype: number;
  offset: number;
  size: number;
  label: string;
  flags: number;
};

export type LayoutId = "x3-crosspoint" | "x4-crosspoint" | "x4pro-stock" | "picco-stock" | "unknown";

export type DeviceDiagnostic = {
  chipName: string;
  flashSizeBytes: number;
  partitionTableSha256: string;
  partitions: Partition[];
  layout: LayoutId;
  selectedModelMatchesLayout: boolean;
  warnings: string[];
};

export type ExpectedPartition = Pick<Partition, "type" | "subtype" | "offset" | "size" | "label">;
export type ReferenceLayout = { id: Exclude<LayoutId, "unknown">; compatibleDevices: DeviceId[]; entries: ExpectedPartition[] };

const baseEntries = [
  { type: 1, subtype: 2, offset: 0x9000, size: 0x5000, label: "nvs" },
  { type: 1, subtype: 0, offset: 0xe000, size: 0x2000, label: "otadata" },
];

// Reference profiles are read-only diagnostic signatures from CrossPoint
// flasher commit e8acfab0af37f9a2bbb7976967d6a8c9c80cbea7. They do not approve
// Folio Nooir writes and do not identify a physical model by themselves.
export const referenceLayouts: readonly ReferenceLayout[] = [
  { id: "x3-crosspoint", compatibleDevices: ["x3"], entries: [
    ...baseEntries,
    { type: 0, subtype: 0x10, offset: 0x10000, size: 0x770000, label: "app0" },
    { type: 0, subtype: 0x11, offset: 0x780000, size: 0x770000, label: "app1" },
    { type: 1, subtype: 0x82, offset: 0xef0000, size: 0x100000, label: "spiffs" },
    { type: 1, subtype: 3, offset: 0xff0000, size: 0x10000, label: "coredump" },
  ] },
  { id: "x4-crosspoint", compatibleDevices: ["x4"], entries: [
    ...baseEntries,
    { type: 0, subtype: 0x10, offset: 0x10000, size: 0x640000, label: "app0" },
    { type: 0, subtype: 0x11, offset: 0x650000, size: 0x640000, label: "app1" },
    { type: 1, subtype: 0x82, offset: 0xc90000, size: 0x360000, label: "spiffs" },
    { type: 1, subtype: 3, offset: 0xff0000, size: 0x10000, label: "coredump" },
  ] },
  { id: "x4pro-stock", compatibleDevices: ["x4pro"], entries: [
    ...baseEntries,
    { type: 0, subtype: 0x10, offset: 0x10000, size: 0x7e0000, label: "app0" },
    { type: 0, subtype: 0x11, offset: 0x7f0000, size: 0x7e0000, label: "app1" },
    { type: 1, subtype: 0x82, offset: 0xfd0000, size: 0x14000, label: "spiffs" },
    { type: 1, subtype: 3, offset: 0xfe4000, size: 0x1c000, label: "coredump" },
  ] },
  { id: "picco-stock", compatibleDevices: ["picco"], entries: [
    { type: 1, subtype: 2, offset: 0x9000, size: 0xc000, label: "nvs" },
    { type: 1, subtype: 0, offset: 0x15000, size: 0x2000, label: "otadata" },
    { type: 0, subtype: 0, offset: 0x20000, size: 0xc0000, label: "factory" },
    { type: 0, subtype: 0x10, offset: 0xe0000, size: 0xe70000, label: "ota_0" },
    { type: 1, subtype: 0x82, offset: 0xf50000, size: 0x80000, label: "spiffs" },
    { type: 1, subtype: 3, offset: 0xfd0000, size: 0x10000, label: "coredump" },
  ] },
];

const TYPE_NAMES: Record<string, Record<string, string>> = {
  "0": { "0": "factory", "16": "app0", "17": "app1" },
  "1": { "0": "otadata", "2": "nvs", "3": "coredump", "130": "spiffs" },
};

function u16(view: DataView, at: number) { return view.getUint16(at, true); }
function u32(view: DataView, at: number) { return view.getUint32(at, true); }

export function parsePartitionTable(data: Uint8Array, flashSize: number): Partition[] {
  if (!Number.isSafeInteger(flashSize) || flashSize <= 0) throw new Error("Detected flash size is unavailable or invalid.");
  if (data.byteLength < 32 || data.byteLength > 0x10000) throw new Error("Partition table read has an invalid length.");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const partitions: Partition[] = [];
  let sawEnd = false;
  for (let at = 0; at + 32 <= data.byteLength; at += 32) {
    const magic = u16(view, at);
    if (magic === 0xffff) { sawEnd = true; break; }
    if (magic === 0xebeb) { sawEnd = true; break; }
    if (magic !== 0x50aa) throw new Error(`Unexpected partition entry marker at 0x${at.toString(16)}.`);
    const type = data[at + 2];
    const subtype = data[at + 3];
    const offset = u32(view, at + 4);
    const size = u32(view, at + 8);
    const labelBytes = data.subarray(at + 12, at + 28);
    const label = new TextDecoder("ascii").decode(labelBytes.subarray(0, labelBytes.indexOf(0) < 0 ? labelBytes.length : labelBytes.indexOf(0)));
    const flags = u32(view, at + 28);
    if (size === 0 || offset + size > flashSize || offset + size < offset) throw new Error(`Partition '${label || "unnamed"}' extends outside detected flash bounds.`);
    const typeName = TYPE_NAMES[String(type)]?.[String(subtype)];
    partitions.push({ type, subtype, offset, size, label: label || typeName || "unknown", flags });
    if (partitions.length > 96) throw new Error("Partition table contains too many entries.");
  }
  if (!sawEnd || partitions.length === 0) throw new Error("Partition table is incomplete or has no end marker.");
  const ordered = [...partitions].sort((a, b) => a.offset - b.offset);
  for (let i = 1; i < ordered.length; i += 1) {
    if (ordered[i - 1]!.offset + ordered[i - 1]!.size > ordered[i]!.offset) throw new Error("Partition table contains overlapping regions.");
  }
  return partitions;
}

function matches(partitions: Partition[], expected: ExpectedPartition[]): boolean {
  return partitions.length === expected.length && expected.every((entry, index) => {
    const actual = partitions[index];
    return actual !== undefined && actual.type === entry.type && actual.subtype === entry.subtype &&
      actual.offset === entry.offset && actual.size === entry.size && actual.label === entry.label;
  });
}

export function identifyLayout(partitions: Partition[]): LayoutId {
  return referenceLayouts.find((layout) => matches(partitions, layout.entries))?.id ?? "unknown";
}

export function verifySelectedDevice(diagnostic: Pick<DeviceDiagnostic, "chipName" | "layout">, selected: DeviceId): boolean {
  const layout = referenceLayouts.find((profile) => profile.id === diagnostic.layout);
  if (!layout || !layout.compatibleDevices.includes(selected)) return false;
  const chip = diagnostic.chipName.toLowerCase();
  const expectedChip = selected === "x3" || selected === "x4" ? "esp32-c3" : "esp32-s3";
  return chip.includes(expectedChip);
}

