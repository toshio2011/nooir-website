import { describe, expect, it } from "vitest";
import { validateResourcePackageEntry } from "./resourcePackageBridge";

const base = {
  category: "language", id: "fr", version: "1.2.3", assetPath: "language/fr/1.2.3/fr.yaml",
  sha256: "a".repeat(64), format: "yaml-v1", bytes: 128,
  compatibleDeviceIds: ["x3", "x4", "x4-pro", "x4-classic", "picco"], compatibleFirmware: ["1.6.8-dev"],
};

describe("Folio ResourcePackageBridge consumer adapter", () => {
  it("accepts exact per-device firmware matches and maps all five website profiles", () => {
    const ids = ["x3", "x4", "x4pro", "x4classic", "picco"] as const;
    for (const deviceId of ids) {
      const { display } = validateResourcePackageEntry(base, { deviceId, firmware: "1.6.8-dev" });
      expect(display).toMatchObject({ kind: "translation", compatibility: "validated", profiles: base.compatibleDeviceIds });
    }
  });

  it("covers each shared package category, including scalable native fonts and dictionaries", () => {
    const examples = [
      { ...base, category: "hyphenation", id: "fi", assetPath: "hyphenation/fi/1.2.3/fi.cphyph", format: "cphyph-v1", bytes: 128 },
      { ...base, category: "bitmap-font", id: "noto-serif-14", assetPath: "bitmap-font/noto-serif-14/1.2.3/face.cpfont", format: "cpfont-v4", bytes: 128, pointSize: 14, styleMask: 3 },
      { ...base, category: "native-font", id: "noto-serif", assetPath: "native-font/noto-serif/1.2.3/regular.ttf", format: "ttf", bytes: 128, minPointSize: 8, maxPointSize: 22, styleMask: 1 },
      { ...base, category: "dictionary", id: "en-dict", assetPath: "dictionary/en-dict/1.2.3/en.zip", format: "stardict-zip-v1", bytes: 128 },
    ];
    expect(examples.map((raw) => validateResourcePackageEntry(raw, { deviceId: "x3", firmware: "1.6.8-dev" }).display.kind))
      .toEqual(["hyphenation", "bitmap-font", "native-font", "dictionary"]);
  });

  it("preserves existing C3 bitmap family IDs and applies profile masks per device", () => {
    for (const family of ["LexendDeca", "Bitter", "NotoSerif"]) {
      const row = { ...base, category: "bitmap-font", id: family,
        assetPath: `bitmap-font/${family}/1.2.3/${family}_14.cpfont`, format: "cpfont-v4", pointSize: 14, styleMask: 15,
        compatibleDeviceIds: ["x3", "x4"] };
      for (const deviceId of ["x3", "x4"] as const) {
        expect(validateResourcePackageEntry(row, { deviceId, firmware: "1.6.8-dev" }).entry.id).toBe(family);
      }
      for (const deviceId of ["x4pro", "x4classic", "picco"] as const) {
        expect(() => validateResourcePackageEntry(row, { deviceId, firmware: "1.6.8-dev" })).toThrow(/incompatible/i);
      }
    }
  });

  it("accepts an all-five-device WordNet dictionary entry with the shared StarDict contract", () => {
    const row = { ...base, category: "dictionary", id: "wordnet-en-3-0",
      version: "1.6.8-dev", assetPath: "dictionary/wordnet-en-3-0/1.6.8-dev/wordnet.zip", format: "stardict-zip-v1", bytes: 20110994 };
    for (const deviceId of ["x3", "x4", "x4pro", "x4classic", "picco"] as const) {
      expect(validateResourcePackageEntry(row, { deviceId, firmware: "1.6.8-dev" }).entry).toMatchObject({
        category: "dictionary", id: "wordnet-en-3-0", format: "stardict-zip-v1", bytes: 20110994,
      });
    }
  });

  it("rejects wrong firmware/device compatibility, path traversal, oversized assets and malformed font ranges", () => {
    expect(() => validateResourcePackageEntry({ ...base, compatibleDeviceIds: ["x3"] }, { deviceId: "picco", firmware: "1.6.8-dev" })).toThrow(/incompatible/i);
    expect(() => validateResourcePackageEntry({ ...base, compatibleFirmware: ["1.6.7"] }, { deviceId: "x3", firmware: "1.6.8-dev" })).toThrow(/incompatible/i);
    expect(() => validateResourcePackageEntry({ ...base, assetPath: "language/fr/1.2.3/../fr.yaml" }, { deviceId: "x3", firmware: "1.6.8-dev" })).toThrow(/path/i);
    expect(() => validateResourcePackageEntry({ ...base, bytes: 65537 }, { deviceId: "x3", firmware: "1.6.8-dev" })).toThrow(/size/i);
    expect(() => validateResourcePackageEntry({ ...base, category: "native-font", format: "ttf", assetPath: "native-font/fr/1.2.3/fr.ttf", minPointSize: 18, maxPointSize: 12, styleMask: 1 }, { deviceId: "x3", firmware: "1.6.8-dev" })).toThrow(/font metrics/i);
    expect(() => validateResourcePackageEntry({ ...base, category: "offline-bundle" }, { deviceId: "x3", firmware: "1.6.8-dev" })).toThrow(/unsupported category/i);
  });
});
