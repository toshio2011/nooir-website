import { describe, expect, it } from "vitest";
import { entriesForWebsiteProfile, folioProfileForWebsiteDevice, reviewInventoryToWebsiteFeed, type WebsiteCatalogFeed } from "./catalogFeed";
import { parseReviewInventory } from "./reviewInventory";

const inventory = parseReviewInventory({
  schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
  productionPublicationEnabled: false, directInstallationEnabled: false,
  entries: [{ kind: "translation", path: "languages/fr.yaml", bytes: 10, sha256: "a".repeat(64), status: "review-only", candidateProfiles: ["x4-pro"], format: "review YAML" }],
});

describe("Website resource catalog presentation adapter", () => {
  it("normalizes Folio review metadata without enabling downloads", () => {
    const feed = reviewInventoryToWebsiteFeed(inventory);
    expect(feed).toMatchObject({ status: "review-only", revision: "5c088a759a51152e30c83a3867ce97dc0eb3f333", manualDownloadsEnabled: false });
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
});
