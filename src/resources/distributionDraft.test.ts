import { describe, expect, it } from "vitest";
import { parseResourceDistributionDraft } from "./distributionDraft";

const digest = "a".repeat(64);
const entry = (overrides: Record<string, unknown> = {}) => ({
  id: "ui-fi", title: "Suomi UI language", category: "language", version: "1.6.8-dev",
  compatibleDeviceIds: ["x3", "x4"], compatibleFirmware: ["1.6.8-dev"], size: 1200, sha256: digest,
  assetPath: `language/ui-fi/1.6.8-dev/fi-${digest}.yaml`, license: "MIT; see notices/MIT-LICENSE.txt",
  instructions: ["Copy to /.crossink/languages/fi.yaml."], ...overrides,
});
const catalog = (resource = entry()) => ({ schemaVersion: 1, catalogVersion: "0.0.0", publishedAt: "2026-12-08T00:00:00Z", resources: [resource] });

describe("C3 Website distribution candidate compatibility", () => {
  it("accepts the candidate's exact X3/original-X4 and 1.6.8-dev compatibility with immutable paths", () => {
    expect(parseResourceDistributionDraft(catalog()).resources[0]).toMatchObject({ id: "ui-fi", compatibleDeviceIds: ["x3", "x4"], compatibleFirmware: ["1.6.8-dev"] });
  });
  it("rejects unsupported device and firmware claims instead of widening candidate compatibility", () => {
    expect(() => parseResourceDistributionDraft(catalog(entry({ compatibleDeviceIds: ["x3", "x4", "x4pro"] })))).toThrow(/compatibility/);
    expect(() => parseResourceDistributionDraft(catalog(entry({ compatibleFirmware: ["1.6.8"] })))).toThrow(/compatibility/);
  });
  it("rejects mutable, traversal, wrong-category and unpinned asset paths", () => {
    for (const assetPath of ["/language/ui-fi/1.6.8-dev/a.yaml", `language/../ui-fi/1.6.8-dev/${digest}.yaml`, `hyphenation/ui-fi/1.6.8-dev/${digest}.yaml`, "language/ui-fi/latest/fi.yaml"]) {
      expect(() => parseResourceDistributionDraft(catalog(entry({ assetPath })))).toThrow(/path/);
    }
  });
  it("rejects duplicate identities, unknown fields and oversized packages", () => {
    expect(() => parseResourceDistributionDraft({ ...catalog(), extra: true })).toThrow(/envelope/);
    expect(() => parseResourceDistributionDraft(catalog(entry({ size: 65 * 1024 })))).toThrow(/category size limit/);
    const cphy = entry({ id: "hyph-de", category: "hyphenation", size: 262145, assetPath: `hyphenation/hyph-de/1.6.8-dev/hyph-de-${digest}.cphyph` });
    expect(() => parseResourceDistributionDraft(catalog(cphy))).toThrow(/category size limit/);
    expect(() => parseResourceDistributionDraft({ ...catalog(), resources: [entry(), entry()] })).toThrow(/identity/);
  });
  it("keeps offline packages explicitly incomplete and rejects a bundle without that warning", () => {
    const bundleHash = "b".repeat(64);
    const bundle = entry({ id: "offline-resources", title: "Offline resources", category: "offline-bundle", size: 1000,
      sha256: bundleHash, assetPath: `offline-bundle/offline-resources/1.6.8-dev/resources-${bundleHash}.zip`,
      instructions: ["Extract to SD.", "This bundle is intentionally incomplete until compatible font packs are ready."] });
    expect(parseResourceDistributionDraft(catalog(bundle)).resources[0]?.complete).toBe(false);
    expect(() => parseResourceDistributionDraft(catalog({ ...bundle, instructions: ["Extract to SD."] }))).toThrow(/completeness label/);
  });
});
