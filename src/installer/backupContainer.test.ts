import { describe, expect, it } from "vitest";
import { BACKUP_CHUNK_BYTES, compareBackupIdentityForInspection, createBackupContainer, createFlashBackupContainer, inspectBackupContainer, type BackupCaptureInput, type BackupDeviceIdentity, type BackupSegmentSource } from "./backupContainer";
import { referenceLayouts } from "./partition";

const digest = "a".repeat(64);
const x4Profile = referenceLayouts.find((profile) => profile.id === "x4-crosspoint")!;
const partition = { ...x4Profile.entries.find((entry) => entry.label === "nvs")!, flags: 0 };
const syntheticDevice: BackupDeviceIdentity = {
  modelId: "x4", identitySource: "read-only-diagnostic", chipName: "ESP32-C3", selectedModelMatchesLayout: true,
  boardRevision: null, firmwareIdentity: null, flashSizeBytes: 0x1000000, layoutId: "x4-crosspoint",
  partitionTableSha256: digest, partitions: x4Profile.entries.map((entry) => ({ ...entry, flags: 0 })),
};
const syntheticUnknownFlash: BackupDeviceIdentity = {
  modelId: "unknown", identitySource: "unknown", chipName: null, selectedModelMatchesLayout: false,
  boardRevision: null, firmwareIdentity: null, flashSizeBytes: 32, layoutId: "unknown", partitionTableSha256: digest,
  partitions: [{ type: 1, subtype: 2, offset: 0, size: 32, label: "synthetic", flags: 0 }],
};

async function* split(bytes: Uint8Array, size = 4): AsyncGenerator<Uint8Array> {
  for (let offset = 0; offset < bytes.byteLength; offset += size) yield bytes.slice(offset, Math.min(offset + size, bytes.byteLength));
}

function dataSegment(id = "reading-state", name = "reading-state.json", bytes = new TextEncoder().encode('{"book":"synthetic"}')): BackupSegmentSource {
  return { id, name, contentType: "application/json", byteLength: bytes.byteLength, chunks: split(bytes, 5) };
}

function input(kind: BackupCaptureInput["kind"], segments: BackupSegmentSource[], device = syntheticDevice): BackupCaptureInput {
  return { kind, createdAt: "2026-12-05T00:00:00.000Z", toolVersion: "test-fixture", device, segments };
}

describe("local checksummed backup container foundation", () => {
  it("captures a synthetic local data stream and verifies manifest and each chunk", async () => {
    const container = await createBackupContainer(input("personal-data", [dataSegment()]));
    const inspected = await inspectBackupContainer(container);
    expect(inspected.integrityVerified).toBe(true);
    expect(inspected.authenticityVerified).toBe(false);
    expect(inspected.restorable).toBe(false);
    expect(inspected.manifest.kind).toBe("personal-data");
    expect(inspected.payloadBytesVerified).toBe(inspected.manifest.segments[0]!.byteLength);
    expect(inspected.verifiedChunks).toBe(inspected.manifest.chunks.length);
    expect(inspected.manifest.device.modelId).toBe("x4");
  });

  it("reports bounded verification progress and stops before returning a canceled result", async () => {
    const container = await createBackupContainer(input("personal-data", [dataSegment("state", "state.json", new TextEncoder().encode("0123456789"))]));
    const progress: Array<{ completedBytes: number; totalBytes: number; verifiedChunks: number; totalChunks: number }> = [];
    const inspected = await inspectBackupContainer(container, globalThis.crypto, { onProgress: (item) => progress.push(item) });
    expect(inspected.verifiedChunks).toBe(2);
    expect(progress).toEqual([
      { completedBytes: 5, totalBytes: 10, verifiedChunks: 1, totalChunks: 2 },
      { completedBytes: 10, totalBytes: 10, verifiedChunks: 2, totalChunks: 2 },
    ]);

    const controller = new AbortController();
    await expect(inspectBackupContainer(container, globalThis.crypto, {
      signal: controller.signal,
      onProgress: () => controller.abort(),
    })).rejects.toThrow(/verification canceled/);
  });

  it("records when a capture used expiring browser temporary storage", async () => {
    const container = await createBackupContainer({ ...input("personal-data", [dataSegment()]), temporaryStorageUsed: true });
    await expect(inspectBackupContainer(container)).resolves.toMatchObject({ manifest: { privacy: { browserStorageWritten: true } } });
  });

  it("requires exact detected bounds and table-matching partition backup ranges", async () => {
    const bytes = new Uint8Array(partition.size);
    const exactPartition: BackupSegmentSource = {
      id: "nvs", name: "nvs partition", contentType: "application/octet-stream", byteLength: bytes.length,
      range: { flashOffset: partition.offset, partitionLabel: partition.label }, chunks: split(bytes, 4096),
    };
    const container = await createBackupContainer(input("firmware-partition", [exactPartition]));
    await expect(inspectBackupContainer(container)).resolves.toMatchObject({ restorable: false, authenticityVerified: false });

    const wrongOffset = { ...exactPartition, range: { flashOffset: partition.offset + 1, partitionLabel: "nvs" } };
    await expect(createBackupContainer(input("firmware-partition", [wrongOffset]))).rejects.toThrow(/match the captured partition table exactly/);
    await expect(createBackupContainer(input("firmware-full", [{
      ...exactPartition, id: "all", name: "full flash", byteLength: 32, range: { flashOffset: 0 }, chunks: split(new Uint8Array(32)),
    }], { ...syntheticUnknownFlash, flashSizeBytes: null }))).rejects.toThrow(/detected flash size/);
  });

  it("requests only exact partition ranges from a read-only adapter and rejects identity mismatches before reads", async () => {
    const calls: Array<[number, number]> = [];
    const reader = { readRange: async (offset: number, length: number) => { calls.push([offset, length]); return new Uint8Array(length); } };
    const container = await createFlashBackupContainer({ kind: "firmware-partition", toolVersion: "test", device: syntheticDevice, partitionLabels: ["nvs"], reader });
    const inspected = await inspectBackupContainer(container);
    expect(calls).toEqual([[partition.offset, partition.size]]);
    expect(inspected.manifest.segments[0]!.range).toEqual({ flashOffset: partition.offset, partitionLabel: "nvs" });

    const mismatchCalls: Array<[number, number]> = [];
    const mismatched = { ...syntheticDevice, selectedModelMatchesLayout: false };
    await expect(createFlashBackupContainer({ kind: "firmware-partition", toolVersion: "test", device: mismatched, partitionLabels: ["nvs"], reader: {
      readRange: async (offset, length) => { mismatchCalls.push([offset, length]); return new Uint8Array(length); },
    } })).rejects.toThrow(/exactly matches the selected device profile/);
    expect(mismatchCalls).toEqual([]);
  });

  it("requires full-flash captures to cover the exact detected flash size", async () => {
    const all = new Uint8Array(syntheticUnknownFlash.flashSizeBytes!);
    const segment: BackupSegmentSource = { id: "flash", name: "full flash", contentType: "application/octet-stream", byteLength: all.length, range: { flashOffset: 0 }, chunks: split(all, 7) };
    const container = await createBackupContainer(input("firmware-full", [segment], syntheticUnknownFlash));
    await expect(inspectBackupContainer(container)).resolves.toMatchObject({
      payloadBytesVerified: syntheticUnknownFlash.flashSizeBytes,
      authenticityVerified: false,
      restorable: false,
      manifest: { device: { modelId: "unknown", layoutId: "unknown" } },
    });
    await expect(createBackupContainer(input("firmware-full", [{ ...segment, byteLength: 31 }], syntheticUnknownFlash))).rejects.toThrow(/exactly the detected flash range/);
  });

  it("captures a synthetic 16 MiB flash in bounded 256 KiB reads and verifies every chunk", async () => {
    const reads: Array<[number, number]> = [];
    const started = performance.now();
    const container = await createFlashBackupContainer({
      kind: "firmware-full", toolVersion: "test", device: syntheticDevice,
      reader: { readRange: async (offset, length) => { reads.push([offset, length]); return new Uint8Array(length); } },
    });
    const inspected = await inspectBackupContainer(container);
    const elapsedMs = Math.round(performance.now() - started);
    expect(reads.length).toBe(64);
    expect(reads.every(([, length]) => length <= BACKUP_CHUNK_BYTES)).toBe(true);
    expect(reads[0]).toEqual([0, BACKUP_CHUNK_BYTES]);
    expect(reads.at(-1)).toEqual([0x1000000 - BACKUP_CHUNK_BYTES, BACKUP_CHUNK_BYTES]);
    expect(inspected.verifiedChunks).toBe(64);
    expect(inspected.payloadBytesVerified).toBe(0x1000000);
    expect(elapsedMs).toBeLessThan(30_000);
  });

  it("does not mix raw flash ranges into private data/settings/SD backup types", async () => {
    const bytes = new Uint8Array(4);
    const withFlashRange = { ...dataSegment("data", "data.bin", bytes), range: { flashOffset: 0 } };
    await expect(createBackupContainer(input("settings", [withFlashRange]))).rejects.toThrow(/remain separate from raw flash/);
    const setting = await createBackupContainer(input("settings", [dataSegment("settings", "settings.json", bytes)]));
    await expect(inspectBackupContainer(setting)).resolves.toMatchObject({ manifest: { kind: "settings" } });
  });

  it("reports wrong model/revision/layout metadata and never grants restore eligibility", () => {
    const saved = { ...syntheticDevice, boardRevision: "x4-rev-a", firmwareIdentity: "folio-nooir-1.6.8-dev" };
    expect(compareBackupIdentityForInspection(saved, saved)).toEqual({ identityMatch: "yes", reasons: [], restorable: false });
    expect(compareBackupIdentityForInspection(saved, { ...saved, boardRevision: "x4-rev-b" })).toMatchObject({ identityMatch: "no", restorable: false });
    expect(compareBackupIdentityForInspection(saved, { ...saved, modelId: "x3" })).toMatchObject({ identityMatch: "no", restorable: false });
    expect(compareBackupIdentityForInspection(saved, { ...saved, layoutId: "picco-stock" })).toMatchObject({ identityMatch: "no", restorable: false });
    expect(compareBackupIdentityForInspection(saved, { ...saved, identitySource: "user-selected" })).toMatchObject({ identityMatch: "unknown", restorable: false });
  });

  it("rejects interrupted, canceled, oversized and incomplete chunk streams without returning a container", async () => {
    const short = { ...dataSegment(), byteLength: 100 };
    await expect(createBackupContainer(input("personal-data", [short]))).rejects.toThrow(/ended before segment/);

    async function* interrupted() { yield new Uint8Array([1, 2]); throw new Error("mock reader disconnected"); }
    await expect(createBackupContainer(input("personal-data", [{ ...dataSegment(), byteLength: 4, chunks: interrupted() }]))).rejects.toThrow(/mock reader disconnected/);

    async function* tooLarge() { yield new Uint8Array(BACKUP_CHUNK_BYTES + 1); }
    await expect(createBackupContainer(input("personal-data", [{ ...dataSegment(), byteLength: BACKUP_CHUNK_BYTES + 1, chunks: tooLarge() }]))).rejects.toThrow(/bounded chunk size/);

    const controller = new AbortController();
    async function* canceled() { yield new Uint8Array([1, 2]); controller.abort(); yield new Uint8Array([3, 4]); }
    await expect(createBackupContainer({ ...input("personal-data", [{ ...dataSegment(), byteLength: 4, chunks: canceled() }]), signal: controller.signal }))
      .rejects.toThrow(/canceled/);
  });

  it("detects manifest edits, payload corruption, truncation and unsupported format versions", async () => {
    const container = await createBackupContainer(input("personal-data", [dataSegment()]));
    const raw = new Uint8Array(await container.arrayBuffer());
    const tamperedPayload = raw.slice(); tamperedPayload[tamperedPayload.length - 1] ^= 0xff;
    await expect(inspectBackupContainer(new Blob([tamperedPayload]))).rejects.toThrow(/chunk checksum/);
    await expect(inspectBackupContainer(new Blob([raw.slice(0, raw.length - 1)]))).rejects.toThrow(/length/);
    const changedManifest = raw.slice(); changedManifest[45] ^= 1;
    await expect(inspectBackupContainer(new Blob([changedManifest]))).rejects.toThrow(/manifest checksum/);
    await expect(inspectBackupContainer(new Blob([new Uint8Array(80)]))).rejects.toThrow(/not a supported/);
  });

  it("keeps device profiles separate when generating partition diagnostics", () => {
    const layouts = referenceLayouts.map(({ id, compatibleDevices, entries }) => ({ id, compatibleDevices, entries }));
    expect(layouts.map(({ id }) => id)).toEqual(["x3-crosspoint", "x4-crosspoint", "x4pro-stock", "picco-stock"]);
    expect(layouts.find(({ id }) => id === "x4pro-stock")!.compatibleDevices).toEqual(["x4pro"]);
    expect(layouts.find(({ id }) => id === "picco-stock")!.compatibleDevices).toEqual(["picco"]);
    expect(layouts.some(({ compatibleDevices }) => compatibleDevices.includes("x4classic"))).toBe(false);
  });
});
