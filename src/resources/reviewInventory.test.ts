import { describe, expect, it } from "vitest";
import { candidateEntriesForDevice, loadReviewInventory, parseReviewInventory, profileHintForWebsiteDevice } from "./reviewInventory";

const entry = {
  kind: "translation", path: "languages/fr.yaml", bytes: 100, sha256: "a".repeat(64),
  status: "review-only", candidateProfiles: ["x3", "x4"], format: "Nooir flat YAML review",
};
const inventory = {
  schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
  productionPublicationEnabled: false, directInstallationEnabled: false,
  entries: [entry],
};

describe("Folio review resource inventory", () => {
  it("accepts only review metadata and keeps candidate profile hints distinct from approval", () => {
    expect(parseReviewInventory(inventory).entries[0]).toMatchObject({ status: "review-only", candidateProfiles: ["x3", "x4"] });
    expect(profileHintForWebsiteDevice("x4pro")).toBe("x4-pro");
    expect(profileHintForWebsiteDevice("x4classic")).toBe("x4-classic");
    const profiles = parseReviewInventory({ ...inventory, entries: [entry, { ...entry, path: "fonts/font.ttf", candidateProfiles: ["x4-pro"] }] });
    expect(candidateEntriesForDevice(profiles, "x3").map((resource) => resource.path)).toEqual(["languages/fr.yaml"]);
    expect(candidateEntriesForDevice(profiles, "x4pro").map((resource) => resource.path)).toEqual(["fonts/font.ttf"]);
    expect(candidateEntriesForDevice(profiles, "picco")).toEqual([]);
  });

  it("rejects inventory that enables publication, installation, invalid paths or unknown profiles", () => {
    expect(() => parseReviewInventory({ ...inventory, productionPublicationEnabled: true })).toThrow(/review-only/i);
    expect(() => parseReviewInventory({ ...inventory, directInstallationEnabled: true })).toThrow(/review-only/i);
    expect(() => parseReviewInventory({ ...inventory, entries: [{ ...entry, path: "../secret" }] })).toThrow(/metadata validation/i);
    expect(() => parseReviewInventory({ ...inventory, entries: [{ ...entry, candidateProfiles: ["s3"] }] })).toThrow(/metadata validation/i);
  });

  it("loads bounded pinned metadata without credentials or resource downloads", async () => {
    let requested = "";
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
      requested = String(input);
      expect(init?.credentials).toBe("omit");
      return new Response(JSON.stringify(inventory), { status: 200 });
    };
    const loaded = await loadReviewInventory(fetcher as typeof fetch);
    expect(requested).toContain("/5c088a759a51152e30c83a3867ce97dc0eb3f333/");
    expect(loaded.entries).toHaveLength(1);
  });
});
