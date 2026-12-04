import { describe, expect, it } from "vitest";
import { parseResourceCatalog } from "./catalog";

const root = "https://nooir.example/nooir-website/resources/";
const valid = {
  schemaVersion: 1,
  catalogVersion: "1.2.0",
  publishedAt: "2026-12-04T00:00:00Z",
  resources: [{
    id: "english-interface", title: "English interface", category: "language", version: "1.2.0",
    compatibleDeviceIds: ["x3", "x4"], compatibleFirmware: ["1.8.0"], size: 3,
    sha256: "a".repeat(64), assetPath: "language/english-interface/1.2.0/english.pack",
    license: "CC BY 4.0", instructions: ["Install using the compatible reader resource manager."],
  }],
};

describe("Nooir Resources distribution catalog", () => {
  it("preserves C3 compatibility, exact integrity metadata, and opaque package paths", () => {
    expect(parseResourceCatalog(valid, root).resources[0]).toMatchObject({
      id: "english-interface", version: "1.2.0", compatibleDeviceIds: ["x3", "x4"],
      compatibleFirmware: ["1.8.0"], size: 3, assetPath: "language/english-interface/1.2.0/english.pack",
    });
  });

  it("rejects paths that escape the versioned same-origin resource directory", () => {
    const unsafe = structuredClone(valid);
    unsafe.resources[0]!.assetPath = "../../outside.bin";
    expect(() => parseResourceCatalog(unsafe, root)).toThrow(/invalid or incomplete/i);
    const wrongVersionPath = structuredClone(valid);
    wrongVersionPath.resources[0]!.assetPath = "language/english-interface/1.1.0/english.pack";
    expect(() => parseResourceCatalog(wrongVersionPath, root)).toThrow(/matching category, id and immutable version/i);
  });

  it("rejects unknown devices, malformed checksums, duplicate package versions and bad roots", () => {
    const unknownDevice = structuredClone(valid);
    unknownDevice.resources[0]!.compatibleDeviceIds = ["unknown"];
    expect(() => parseResourceCatalog(unknownDevice, root)).toThrow(/invalid or incomplete/i);
    const badDigest = structuredClone(valid);
    badDigest.resources[0]!.sha256 = "not-a-sha256";
    expect(() => parseResourceCatalog(badDigest, root)).toThrow(/invalid or incomplete/i);
    const missingCompatibility = structuredClone(valid);
    missingCompatibility.resources[0]!.compatibleFirmware = [];
    expect(() => parseResourceCatalog(missingCompatibility, root)).toThrow(/invalid or incomplete/i);
    const duplicate = structuredClone(valid);
    duplicate.resources.push(structuredClone(duplicate.resources[0]!));
    expect(() => parseResourceCatalog(duplicate, root)).toThrow(/repeats a package version/i);
    expect(() => parseResourceCatalog(valid, "https://nooir.example/resources-old/")).toThrow(/root is invalid/i);
  });
});
