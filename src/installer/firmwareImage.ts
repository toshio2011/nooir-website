import { identifyLayout, verifySelectedDevice, type Partition } from "./partition";
import type { DeviceId } from "../deviceCatalog";
import type { FirmwareKind, ReleaseArtifact } from "./manifest";
import type { DeviceDiagnostic } from "./partition";
import type { FlashFreqValues, FlashModeValues, FlashSizeValues } from "esptool-js";

export type ApprovedInstallPlan = {
  id: string;
  approved: true;
  deviceId: DeviceId;
  expectedLayout: DeviceDiagnostic["layout"];
  expectedChipSubstring: string;
  firmwareKind: "first-install";
  targetPartitionLabel: string;
  protectedPartitionLabels: string[];
  expectedChipId: number;
  expectedFlashSizeBytes: number;
  flashMode: FlashModeValues;
  flashFreq: FlashFreqValues;
  flashSize: FlashSizeValues;
  writeBootSelector?: { offset: number; bytes: Uint8Array };
  recoveryNotes: string;
};

// Device-specific installation plans remain empty until acceptance gates pass.
export const APPROVED_INSTALL_PLANS: readonly ApprovedInstallPlan[] = Object.freeze([]);

export type FlashAdapter = {
  writeFlash(address: number, bytes: Uint8Array, onProgress: (written: number, total: number) => void): Promise<void>;
  readFlash(address: number, length: number, onProgress: (read: number, total: number) => void): Promise<Uint8Array>;
  writeBootSelector?(offset: number, bytes: Uint8Array): Promise<void>;
  reset(): Promise<void>;
};

export type FlashProgress = { stage: "verifying" | "writing" | "readback" | "selecting" | "resetting"; value: number };

function flashSizeOptionBytes(size: FlashSizeValues): number | null {
  if (size === "256KB") return 256 * 1024;
  if (size === "512KB") return 512 * 1024;
  const match = /^(1|2|4|8|16|32|64|128)MB(?:-c1)?$/.exec(size);
  return match ? Number(match[1]) * 1024 * 1024 : null;
}

function overlap(a: number, aSize: number, b: number, bSize: number): boolean {
  return a < b + bSize && b < a + aSize;
}

export function inspectEspImage(bytes: Uint8Array, expectedChipId?: number): { chipId: number; segmentCount: number } {
  if (bytes.byteLength < 24 || bytes[0] !== 0xe9) throw new Error("This file is not a valid ESP application image.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const segmentCount = bytes[1]!;
  const chipId = view.getUint16(12, true);
  if (segmentCount < 1 || segmentCount > 16) throw new Error("ESP image segment count is invalid.");
  if (expectedChipId !== undefined && chipId !== expectedChipId) throw new Error("Firmware chip identifier does not match the approved plan.");
  return { chipId, segmentCount };
}

export function validateInstallTarget(
  artifact: ReleaseArtifact,
  bytes: Uint8Array,
  selectedDevice: DeviceId,
  diagnostic: DeviceDiagnostic,
  plan: ApprovedInstallPlan,
): { address: number; partition: Partition } {
  if (artifact.kind !== "first-install" || plan.firmwareKind !== "first-install") {
    throw new Error("This release is an OTA or recovery image, not an approved first-install image.");
  }
  if (artifact.deviceId !== selectedDevice || plan.deviceId !== selectedDevice) throw new Error("Selected device, manifest and installation plan do not agree.");
  if (!plan.approved) throw new Error("The device-specific installation plan has not passed approval.");
  if (diagnostic.layout === "unknown" || diagnostic.layout !== plan.expectedLayout) throw new Error("The installed partition layout is not approved for this plan.");
  if (!Number.isSafeInteger(diagnostic.flashSizeBytes) || diagnostic.flashSizeBytes <= 0 || diagnostic.flashSizeBytes !== plan.expectedFlashSizeBytes) {
    throw new Error("Detected flash size does not match the approved device plan.");
  }
  if (flashSizeOptionBytes(plan.flashSize) !== plan.expectedFlashSizeBytes) {
    throw new Error("Approved plan flash-size setting does not match its expected device flash size.");
  }
  if (!/^[a-f0-9]{64}$/i.test(diagnostic.partitionTableSha256) || identifyLayout(diagnostic.partitions) !== diagnostic.layout) {
    throw new Error("The complete partition diagnostic is invalid or does not match the approved layout.");
  }
  if (!diagnostic.chipName.toLowerCase().includes(plan.expectedChipSubstring.toLowerCase())) throw new Error("Detected chip family does not match the installation plan.");
  if (!diagnostic.selectedModelMatchesLayout || !verifySelectedDevice({ chipName: diagnostic.chipName, layout: diagnostic.layout }, selectedDevice)) {
    throw new Error("The selected device does not match the detected hardware and partition profile.");
  }
  inspectEspImage(bytes, plan.expectedChipId);
  const partition = diagnostic.partitions.find((item) => item.label === plan.targetPartitionLabel);
  if (!partition) throw new Error("Approved target partition is missing from the device.");
  if (bytes.byteLength === 0 || bytes.byteLength > partition.size) throw new Error("Firmware size does not fit the approved target partition.");
  const sectors = Math.ceil(bytes.byteLength / 4096) * 4096;
  if (partition.offset % 4096 !== 0 || sectors > partition.size) throw new Error("Firmware write would extend beyond a safe, sector-aligned partition.");
  for (const label of plan.protectedPartitionLabels) {
    const protectedPartition = diagnostic.partitions.find((item) => item.label === label);
    if (!protectedPartition || overlap(partition.offset, sectors, protectedPartition.offset, protectedPartition.size)) {
      throw new Error(`Write target overlaps or cannot verify protected partition '${label}'.`);
    }
  }
  if (plan.writeBootSelector && !plan.writeBootSelector.bytes.length) throw new Error("Approved boot selector data is empty.");
  return { address: partition.offset, partition };
}

export async function flashVerifiedFirstInstall(input: {
  manifestVerified: boolean;
  artifact: ReleaseArtifact;
  bytes: Uint8Array;
  selectedDevice: DeviceId;
  diagnostic: DeviceDiagnostic;
  plan: ApprovedInstallPlan;
  adapter: FlashAdapter;
  verifyBytes: (artifact: ReleaseArtifact, bytes: Uint8Array) => Promise<void>;
  onProgress?: (progress: FlashProgress) => void;
}): Promise<void> {
  if (!input.manifestVerified) throw new Error("Firmware is blocked because the release manifest is not authenticated.");
  input.onProgress?.({ stage: "verifying", value: 0 });
  await input.verifyBytes(input.artifact, input.bytes);
  const target = validateInstallTarget(input.artifact, input.bytes, input.selectedDevice, input.diagnostic, input.plan);
  input.onProgress?.({ stage: "verifying", value: 1 });
  await input.adapter.writeFlash(target.address, input.bytes, (written, total) => {
    input.onProgress?.({ stage: "writing", value: total > 0 ? written / total : 0 });
  });
  const readback = await input.adapter.readFlash(target.address, input.bytes.byteLength, (read, total) => {
    input.onProgress?.({ stage: "readback", value: total > 0 ? read / total : 0 });
  });
  if (readback.byteLength !== input.bytes.byteLength) throw new Error("Post-write readback returned an incomplete image.");
  await input.verifyBytes(input.artifact, readback);
  if (input.plan.writeBootSelector) {
    if (!input.adapter.writeBootSelector) throw new Error("Approved boot selector operation is unavailable.");
    input.onProgress?.({ stage: "selecting", value: 0 });
    await input.adapter.writeBootSelector(input.plan.writeBootSelector.offset, input.plan.writeBootSelector.bytes);
    input.onProgress?.({ stage: "selecting", value: 1 });
  }
  input.onProgress?.({ stage: "resetting", value: 0 });
  await input.adapter.reset();
  input.onProgress?.({ stage: "resetting", value: 1 });
}

