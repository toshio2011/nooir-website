import { ESPLoader, Transport } from "esptool-js";
import type { DeviceId } from "../deviceCatalog";
import { sha256Hex } from "./manifest";
import { identifyLayout, parsePartitionTable, verifySelectedDevice, type DeviceDiagnostic } from "./partition";

type SerialDevice = { usbVendorId?: number; usbProductId?: number };
type SerialPortLike = {
  getInfo(): SerialDevice;
  open(options: { baudRate: number; bufferSize?: number }): Promise<void>;
  close(): Promise<void>;
  readable?: ReadableStream<Uint8Array> | null;
  writable?: WritableStream<Uint8Array> | null;
};
type SerialApiLike = { requestPort(options?: { filters?: { usbVendorId?: number }[] }): Promise<SerialPortLike> };

export function hasWebSerial(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export function parseDetectedFlashSize(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^(256|512)KB$|^(1|2|4|8|16|32|64|128|256)MB$/.exec(value);
  if (!match) return null;
  const bytes = match[1] ? Number(match[1]) * 1024 : Number(match[2]) * 1024 * 1024;
  return Number.isSafeInteger(bytes) && bytes > 0 ? bytes : null;
}

export async function readOnlyDiagnostic(
  selectedDevice: DeviceId,
  onProgress: (message: string) => void = () => {},
): Promise<DeviceDiagnostic> {
  if (!hasWebSerial()) throw new Error("Web Serial is unavailable. Use a current Chromium browser on desktop over HTTPS, or download firmware manually once a verified release is published.");
  const serial = (navigator as Navigator & { serial: SerialApiLike }).serial;
  const port = await serial.requestPort();
  const transport = new Transport(port as never, true);
  const loader = new ESPLoader({
    transport,
    baudrate: 115200,
    debugLogging: false,
    terminal: { clean() {}, write() {}, writeLine() {} },
    serialOptions: { bufferSize: 65536 },
  });
  try {
    onProgress("Connecting to the reader bootloader. No flash writes are performed.");
    const chipName = await loader.main();
    onProgress("Detecting flash size from the attached flash ID.");
    const detectedFlashSize = await loader.detectFlashSize();
    if (!detectedFlashSize) throw new Error("Flash size could not be detected. Partition inspection stopped without assuming a default size.");
    const flashSizeBytes = parseDetectedFlashSize(detectedFlashSize);
    if (flashSizeBytes === null) {
      throw new Error("Detected flash size is invalid. Partition inspection stopped.");
    }
    onProgress("Reading the partition table at 0x8000.");
    const raw = await loader.readFlash(0x8000, 0x1000, (_packet, progress, total) => {
      if (total > 0) onProgress(`Reading partition table · ${Math.round((progress / total) * 100)}%`);
    });
    const partitions = parsePartitionTable(raw, flashSizeBytes);
    const layout = identifyLayout(partitions);
    const partitionTableSha256 = await sha256Hex(raw);
    const partial = { chipName, flashSizeBytes, partitionTableSha256, partitions, layout };
    const selectedModelMatchesLayout = verifySelectedDevice(partial, selectedDevice);
    const warnings: string[] = [];
    if (layout === "unknown") warnings.push("Partition layout is unknown. Firmware installation is blocked.");
    if (!selectedModelMatchesLayout) warnings.push("Selected device does not match the detected chip and partition profile.");
    warnings.push("Read-only diagnostic: no flash data was changed. Connecting can reset the reader and briefly run a RAM flasher stub.");
    return { ...partial, selectedModelMatchesLayout, warnings };
  } finally {
    await transport.disconnect().catch(() => undefined);
  }
}
