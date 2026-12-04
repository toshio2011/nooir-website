import { ESPLoader, Transport } from "esptool-js";
import type { DeviceId } from "../deviceCatalog";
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
    onProgress("Reading the partition table at 0x8000.");
    const raw = await loader.readFlash(0x8000, 0x1000, (_packet, progress, total) => {
      if (total > 0) onProgress(`Reading partition table · ${Math.round((progress / total) * 100)}%`);
    });
    const partitions = parsePartitionTable(raw);
    const layout = identifyLayout(partitions);
    const partial = { chipName, partitions, layout };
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
