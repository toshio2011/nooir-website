import { describe, expect, it } from "vitest";
import { entriesForWebsiteProfile, folioProfileForWebsiteDevice, groupFontFamilies, reviewInventoryToWebsiteFeed, type WebsiteCatalogFeed } from "./catalogFeed";
import { parseReviewInventory } from "./reviewInventory";

const inventory = parseReviewInventory({
  schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
  productionPublicationEnabled: false, directInstallationEnabled: false,
  entries: [{ kind: "translation", path: "languages/fr.yaml", bytes: 10, sha256: "a".repeat(64), status: "review-only", candidateProfiles: ["x4-pro"], format: "review YAML" }],
});

describe("Website resource catalog presentation adapter", () => {
  it("normalizes Folio review metadata without enabling downloads", () => {
    const feed = reviewInventoryToWebsiteFeed(inventory);
    expect(feed).toMatchObject({ status: "review-only", revision: "5fa605e48f6ddabed12b2c24d6c6ad4623293ae6", manualDownloadsEnabled: false });
    expect(entriesForWebsiteProfile(feed, "x4pro").map((entry) => entry.path)).toEqual(["languages/fr.yaml"]);
    expect(folioProfileForWebsiteDevice("x4classic")).toBe("x4-classic");
  });

  it("requires validated profile metadata in an approved feed", () => {
    const reviewFeed = reviewInventoryToWebsiteFeed(inventory);
    const falselyApproved = { ...reviewFeed, status: "approved" } as WebsiteCatalogFeed;
    expect(entriesForWebsiteProfile(falselyApproved, "x4pro")).toEqual([]);
    const accepted: WebsiteCatalogFeed = {
      ...falselyApproved,
      entries: reviewFeed.entries.map((entry) => ({ ...entry, compatibility: "validated" })),
    };
    expect(entriesForWebsiteProfile(accepted, "x4pro")).toHaveLength(1);
    expect(entriesForWebsiteProfile(accepted, "x3")).toEqual([]);
  });

  it("maps and filters only the five catalog device profiles", () => {
    const profiles = [
      ["x3", "x3"], ["x4", "x4"], ["x4pro", "x4-pro"], ["x4classic", "x4-classic"], ["picco", "picco"],
    ] as const;
    const allProfiles: WebsiteCatalogFeed = {
      ...reviewInventoryToWebsiteFeed({ entries: profiles.map(([, profile], index) => ({
        kind: "translation", path: `languages/${index}.yaml`, bytes: 10, sha256: String(index + 1).repeat(64),
        status: "review-only", candidateProfiles: [profile], format: "review YAML",
      })) }),
    };
    for (const [websiteId, folioId] of profiles) {
      expect(folioProfileForWebsiteDevice(websiteId)).toBe(folioId);
      expect(entriesForWebsiteProfile(allProfiles, websiteId).map(({ path }) => path)).toEqual([`languages/${profiles.findIndex(([id]) => id === websiteId)}.yaml`]);
    }
  });

  it("groups any number of bitmap families/sizes and native font styles from catalog metadata", () => {
    const fonts = parseReviewInventory({
      schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
      productionPublicationEnabled: false, directInstallationEnabled: false,
      entries: [
        { kind: "bitmap-font", path: "fonts/bitmap/Aster/Aster_22.cpfont", bytes: 11, sha256: "1".repeat(64), status: "review-only", candidateProfiles: [], format: "CPFONT v4", family: "Aster", pointSize: 22 },
        { kind: "bitmap-font", path: "fonts/bitmap/Aster/Aster_8.cpfont", bytes: 12, sha256: "2".repeat(64), status: "review-only", candidateProfiles: [], format: "CPFONT v4", family: "Aster", pointSize: 8 },
        { kind: "bitmap-font", path: "fonts/bitmap/Extra/Extra_14.cpfont", bytes: 13, sha256: "3".repeat(64), status: "review-only", candidateProfiles: [], format: "CPFONT v4", family: "Extra", pointSize: 14 },
        { kind: "native-font", path: "fonts/native/Aster/regular.ttf", bytes: 14, sha256: "4".repeat(64), status: "review-only", candidateProfiles: [], format: "TTF", family: "Aster", style: "regular" },
        { kind: "native-font", path: "fonts/native/Aster/bold.ttf", bytes: 15, sha256: "5".repeat(64), status: "review-only", candidateProfiles: [], format: "TTF", family: "Aster", style: "bold" },
      ],
    });
    const groups = groupFontFamilies(reviewInventoryToWebsiteFeed(fonts));
    expect(groups.map((group) => `${group.family}/${group.kind}`)).toEqual([
      "Aster/bitmap-font", "Aster/native-font", "Extra/bitmap-font",
    ]);
    expect(groups[0]?.entries.map((entry) => entry.pointSize)).toEqual([8, 22]);
    expect(groups[1]?.entries.map((entry) => entry.style)).toEqual(["bold", "regular"]);

    const nineFamilies = parseReviewInventory({
      schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
      productionPublicationEnabled: false, directInstallationEnabled: false,
      entries: Array.from({ length: 9 }, (_, index) => [8, 22].map((pointSize) => ({
        kind: "bitmap-font", path: `fonts/bitmap/Family${index}/Family${index}_${pointSize}.cpfont`,
        bytes: 20 + pointSize, sha256: String(index + 1).repeat(64), status: "review-only",
        candidateProfiles: [], format: "CPFONT v4", family: `Family${index}`, pointSize,
      }))).flat(),
    });
    const expanded = groupFontFamilies(reviewInventoryToWebsiteFeed(nineFamilies));
    expect(expanded).toHaveLength(9);
    expect(expanded.every((group) => group.entries.map((entry) => entry.pointSize).join(",") === "8,22")).toBe(true);
  });
});
