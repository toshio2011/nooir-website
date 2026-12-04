import { describe, expect, it } from "vitest";
import { findManualFirmwareAsset, findReleaseChecksumAsset, type PublicRelease } from "./releases";

const release: PublicRelease = {
  id: 1, tag_name: "1.6.7", name: "Folio Nooir 1.6.7", prerelease: false,
  published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/folio-nooir/releases/tag/1.6.7",
  body: "Synthetic test release", assets: [
    { id: 2, name: "firmware.bin", size: 128, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/1.6.7/firmware.bin", digest: "sha256:" + "a".repeat(64) },
    { id: 3, name: "SHA256SUMS.txt", size: 80, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/1.6.7/SHA256SUMS.txt" },
  ],
};

describe("manual firmware download metadata", () => {
  it("selects only the canonical device BIN from the official versioned release URL", () => {
    expect(findManualFirmwareAsset(release, "x3")?.name).toBe("firmware.bin");
    expect(findManualFirmwareAsset(release, "x4")?.size).toBe(128);
    expect(findManualFirmwareAsset(release, "x4pro")).toBeUndefined();
    expect(findReleaseChecksumAsset(release)?.name).toBe("SHA256SUMS.txt");
  });

  it("rejects lookalike URLs, query strings and noncanonical assets", () => {
    const altered = {
      ...release,
      assets: [{ ...release.assets[0]!, browser_download_url: "https://github.com.attacker.example/toshio2011/folio-nooir/releases/download/1.6.7/firmware.bin" }],
    };
    expect(findManualFirmwareAsset(altered, "x4")).toBeUndefined();
    const query = { ...release, assets: [{ ...release.assets[0]!, browser_download_url: release.assets[0]!.browser_download_url + "?source=other" }] };
    expect(findManualFirmwareAsset(query, "x4")).toBeUndefined();
    const wrongTag = { ...release, assets: [{ ...release.assets[0]!, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/other/firmware.bin" }] };
    expect(findManualFirmwareAsset(wrongTag, "x4")).toBeUndefined();
  });
});
