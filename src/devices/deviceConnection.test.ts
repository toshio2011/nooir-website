import { describe, expect, it } from "vitest";
import {
  createSavedDevice,
  demoDeviceAdapter,
  firmwareProfiles,
  loadSavedDevices,
  normalizeReaderAddress,
  saveDevices,
  SAVED_DEVICE_STORAGE_KEY,
  type SavedDevice,
} from "./deviceConnection";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem(key: string) { return entries.get(key) ?? null; },
    setItem(key: string, value: string) { entries.set(key, value); },
  };
}

describe("local reader address and adapter model", () => {
  it("normalizes private reader IPs and local hostnames without paths", () => {
    expect(normalizeReaderAddress("http://192.168.4.1/")).toBe("192.168.4.1");
    expect(normalizeReaderAddress(" CROSSPOINT.Local ")).toBe("crosspoint.local");
    expect(normalizeReaderAddress("reader.home.arpa")).toBe("reader.home.arpa");
    expect(normalizeReaderAddress("reader.local:80")).toBe("reader.local");
  });

  it("rejects secure URLs, public IPs, paths, credentials, and unsupported ports", () => {
    for (const value of [
      "https://reader.local", "8.8.8.8", "192.168.1.20/files", "reader.local?x=1",
      "user@reader.local", "reader.local:8080", "https://example.org", "reader.example.org", "javascript:alert(1)",
    ]) expect(() => normalizeReaderAddress(value)).toThrow();
  });

  it("stores only bounded local reader identity and restores valid records", () => {
    const storage = memoryStorage();
    const device: SavedDevice = createSavedDevice({
      address: "http://192.168.1.55/", label: "Reading nook", profileId: "folio-nooir", addedAt: 42,
    });
    saveDevices([device], storage);
    expect(JSON.parse(storage.getItem(SAVED_DEVICE_STORAGE_KEY) ?? "null")).toEqual([device]);
    expect(loadSavedDevices(storage)).toEqual([device]);
  });

  it("drops corrupted or public addresses from a remembered-device record", () => {
    const storage = memoryStorage();
    storage.setItem(SAVED_DEVICE_STORAGE_KEY, JSON.stringify([
      { id: "8.8.8.8", address: "8.8.8.8", label: "Public", profileId: "folio-nooir", addedAt: 0 },
      { id: "reader.local", address: "reader.local", label: "Reader", profileId: "crosspoint", addedAt: 0 },
      null,
    ]));
    expect(loadSavedDevices(storage).map((entry) => entry.address)).toEqual(["reader.local"]);
  });

  it("serves a clearly synthetic status and file list through the shared adapter interface", async () => {
    const snapshot = await demoDeviceAdapter.connect();
    const files = await demoDeviceAdapter.listFiles("/Books");
    expect(snapshot).toMatchObject({ simulated: true, hardware: "XTEINK X4 · demo fixture", batteryPercent: 73 });
    expect(files.map((file) => file.name)).toEqual(["Synthetic Sample.epub", "Comics"]);
    expect(await demoDeviceAdapter.listFiles("/missing")).toEqual([]);
  });

  it("keeps proposed secure-connection gates closed for unverified and protocol-hint identities", () => {
    const unknown = firmwareProfiles.find((profile) => profile.id === "unknown")!;
    const crossPoint = firmwareProfiles.find((profile) => profile.id === "crosspoint")!;
    const crossInk = firmwareProfiles.find((profile) => profile.id === "crossink")!;
    expect(unknown.capabilities).toEqual(["firmware.ui.open"]);
    expect(crossPoint.statusIdentity).toContain("protocol hint, not authenticated hardware identity");
    expect(crossInk.statusIdentity).toContain("does not distinguish CrossInk from CrossPoint");
    expect([...unknown.capabilities, ...crossPoint.capabilities, ...crossInk.capabilities]).not.toContain("device.pair");
  });
});
