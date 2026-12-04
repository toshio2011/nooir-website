import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const mockSerial = vi.hoisted(() => ({
  main: vi.fn(),
  readFlash: vi.fn(),
  disconnect: vi.fn(),
}));
vi.mock("esptool-js", () => ({
  Transport: class {
    constructor(_port: unknown, _trace?: boolean) {}
    disconnect() { return mockSerial.disconnect(); }
  },
  ESPLoader: class {
    constructor(_options: unknown) {}
    main() { return mockSerial.main(); }
    readFlash(addr: number, size: number, callback: unknown) { return mockSerial.readFlash(addr, size, callback); }
  },
}));
import { hasWebSerial, readOnlyDiagnostic } from "./serialDiagnostics";

function makeX4Table(): Uint8Array {
  const bytes = new Uint8Array(4096), view = new DataView(bytes.buffer);
  const entries = [
    [1, 2, 0x9000, 0x5000, "nvs"], [1, 0, 0xe000, 0x2000, "otadata"],
    [0, 0x10, 0x10000, 0x640000, "app0"], [0, 0x11, 0x650000, 0x640000, "app1"],
    [1, 0x82, 0xc90000, 0x360000, "spiffs"], [1, 3, 0xff0000, 0x10000, "coredump"],
  ] as const;
  entries.forEach(([type, subtype, offset, size, label], i) => {
    const at = i * 32; view.setUint16(at, 0x50aa, true); bytes[at + 2] = type; bytes[at + 3] = subtype;
    view.setUint32(at + 4, offset, true); view.setUint32(at + 8, size, true); bytes.set(new TextEncoder().encode(label), at + 12);
  });
  view.setUint16(entries.length * 32, 0xffff, true);
  return bytes;
}

describe("mocked Web Serial diagnostics", () => {
  beforeEach(() => {
    mockSerial.main.mockReset().mockResolvedValue("ESP32-C3");
    mockSerial.readFlash.mockReset().mockImplementation((_addr, _size, callback) => {
      (callback as (packet: Uint8Array, progress: number, total: number) => void)?.(new Uint8Array(), 4096, 4096);
      return Promise.resolve(makeX4Table());
    });
    mockSerial.disconnect.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reports unsupported browser transport before requesting a port", async () => {
    vi.stubGlobal("navigator", {});
    expect(hasWebSerial()).toBe(false);
    await expect(readOnlyDiagnostic("x4")).rejects.toThrow(/Web Serial is unavailable/);
  });

  it("reads an exact layout using a mocked Web Serial port and performs no writes", async () => {
    const requestPort = vi.fn().mockResolvedValue({});
    vi.stubGlobal("navigator", { serial: { requestPort } });
    const progress: string[] = [];
    const result = await readOnlyDiagnostic("x4", (message) => progress.push(message));
    expect(result.layout).toBe("x4-crosspoint");
    expect(result.selectedModelMatchesLayout).toBe(true);
    expect(mockSerial.readFlash).toHaveBeenCalledWith(0x8000, 0x1000, expect.any(Function));
    expect(mockSerial.disconnect).toHaveBeenCalledTimes(1);
    expect(progress.at(-1)).toMatch(/100%/);
  });

  it("fails closed for an unknown partition table", async () => {
    vi.stubGlobal("navigator", { serial: { requestPort: vi.fn().mockResolvedValue({}) } });
    const table = makeX4Table(); new DataView(table.buffer).setUint32(5 * 32 + 4, 0xff1000, true); new DataView(table.buffer).setUint32(5 * 32 + 8, 0xe000, true);
    mockSerial.readFlash.mockResolvedValue(table);
    const result = await readOnlyDiagnostic("x4");
    expect(result.layout).toBe("unknown");
    expect(result.selectedModelMatchesLayout).toBe(false);
    expect(result.warnings.join(" ")).toMatch(/blocked/);
  });
});
