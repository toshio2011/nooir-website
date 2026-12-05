import { describe, expect, it, vi } from "vitest";
import { APPROVED_INSTALL_PLANS, flashVerifiedFirstInstall, type ApprovedInstallPlan, type FlashAdapter } from "./firmwareImage";
import type { ReleaseArtifact } from "./manifest";
import type { DeviceDiagnostic } from "./partition";

const image = new Uint8Array(32);
image[0] = 0xe9; image[1] = 1;
new DataView(image.buffer).setUint16(12, 5, true); // ESP32-C3 image header ID.
const artifact: ReleaseArtifact = { deviceId: "x4", filename: "firmware.bin", kind: "first-install", sha256: "0".repeat(64), size: image.length, version: "test", channel: "stable" };
const plan: ApprovedInstallPlan = {
  id: "test-x4-first-install", approved: true, deviceId: "x4", expectedLayout: "x4-crosspoint",
  expectedChipSubstring: "ESP32-C3", expectedChipId: 5, firmwareKind: "first-install",
  expectedFlashSizeBytes: 0x1000000,
  targetPartitionLabel: "app0", protectedPartitionLabels: ["nvs", "otadata", "app1", "spiffs", "coredump"],
  flashMode: "dio", flashFreq: "40m", flashSize: "16MB",
  recoveryNotes: "Synthetic test only.",
};
const diagnostic: DeviceDiagnostic = {
  chipName: "ESP32-C3", flashSizeBytes: 0x1000000, partitionTableSha256: "0".repeat(64),
  layout: "x4-crosspoint", selectedModelMatchesLayout: true, warnings: [],
  partitions: [
    { type: 1, subtype: 2, offset: 0x9000, size: 0x5000, label: "nvs", flags: 0 },
    { type: 1, subtype: 0, offset: 0xe000, size: 0x2000, label: "otadata", flags: 0 },
    { type: 0, subtype: 0x10, offset: 0x10000, size: 0x640000, label: "app0", flags: 0 },
    { type: 0, subtype: 0x11, offset: 0x650000, size: 0x640000, label: "app1", flags: 0 },
    { type: 1, subtype: 0x82, offset: 0xc90000, size: 0x360000, label: "spiffs", flags: 0 },
    { type: 1, subtype: 3, offset: 0xff0000, size: 0x10000, label: "coredump", flags: 0 },
  ],
};

function fakeAdapter(overrides: Partial<FlashAdapter> = {}) {
  return {
    writeFlash: vi.fn(async () => {}),
    readFlash: vi.fn(async (_at: number, length: number) => image.slice(0, length)),
    writeBootSelector: vi.fn(async () => {}),
    reset: vi.fn(async () => {}),
    ...overrides,
  };
}
const verifyBytes = async (_artifact: ReleaseArtifact, _bytes: Uint8Array) => {};

describe("fail-closed first-install flash pipeline", () => {
  it("ships with no device installation plans enabled", () => {
    expect(APPROVED_INSTALL_PLANS).toEqual([]);
  });
  it("does not write when the manifest is not authenticated", async () => {
    const adapter = fakeAdapter();
    await expect(flashVerifiedFirstInstall({ manifestVerified: false, artifact, bytes: image, selectedDevice: "x4", diagnostic, plan, adapter, verifyBytes })).rejects.toThrow(/manifest is not authenticated/);
    expect(adapter.writeFlash).not.toHaveBeenCalled();
  });
  it("rejects unsupported layouts before the first write", async () => {
    const adapter = fakeAdapter();
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic: { ...diagnostic, layout: "unknown" }, plan, adapter, verifyBytes })).rejects.toThrow(/partition layout is not approved/);
    expect(adapter.writeFlash).not.toHaveBeenCalled();
  });
  it("rejects an incorrect ESP image chip ID before the first write", async () => {
    const adapter = fakeAdapter();
    const wrong = image.slice(); new DataView(wrong.buffer).setUint16(12, 9, true);
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: wrong, selectedDevice: "x4", diagnostic, plan, adapter, verifyBytes })).rejects.toThrow(/chip identifier/);
    expect(adapter.writeFlash).not.toHaveBeenCalled();
  });
  it("rejects a selected model mismatch even when the processor family matches", async () => {
    const adapter = fakeAdapter();
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic: { ...diagnostic, selectedModelMatchesLayout: false }, plan, adapter, verifyBytes })).rejects.toThrow(/selected device does not match/);
    expect(adapter.writeFlash).not.toHaveBeenCalled();
  });
  it("rejects a flash-size or complete-table mismatch before the first write", async () => {
    const adapter = fakeAdapter();
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic: { ...diagnostic, flashSizeBytes: 8 * 1024 * 1024 }, plan, adapter, verifyBytes }))
      .rejects.toThrow(/flash size does not match/);
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic, plan: { ...plan, flashSize: "8MB" }, adapter, verifyBytes }))
      .rejects.toThrow(/plan flash-size setting/);
    const changed = diagnostic.partitions.map((part) => ({ ...part })); changed[0]!.label = "unknown";
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic: { ...diagnostic, partitions: changed }, plan, adapter, verifyBytes }))
      .rejects.toThrow(/complete partition diagnostic/);
    expect(adapter.writeFlash).not.toHaveBeenCalled();
  });
  it("stops after an interrupted write and does not read back or reset", async () => {
    const adapter = fakeAdapter({ writeFlash: vi.fn(async () => { throw new Error("transport disconnected"); }) });
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic, plan, adapter, verifyBytes })).rejects.toThrow(/transport disconnected/);
    expect(adapter.readFlash).not.toHaveBeenCalled();
    expect(adapter.reset).not.toHaveBeenCalled();
  });
  it("verifies the readback before selecting boot or resetting", async () => {
    const adapter = fakeAdapter();
    let verifyCount = 0;
    const verify = vi.fn(async (_a: ReleaseArtifact, _b: Uint8Array) => { verifyCount += 1; if (verifyCount === 2) throw new Error("checksum mismatch"); });
    await expect(flashVerifiedFirstInstall({ manifestVerified: true, artifact, bytes: image, selectedDevice: "x4", diagnostic, plan: { ...plan, writeBootSelector: { offset: 0xe000, bytes: Uint8Array.of(1) } }, adapter, verifyBytes: verify })).rejects.toThrow(/checksum mismatch/);
    expect(adapter.writeFlash).toHaveBeenCalledTimes(1);
    expect(adapter.writeBootSelector).not.toHaveBeenCalled();
    expect(adapter.reset).not.toHaveBeenCalled();
  });
});
