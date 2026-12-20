import { describe, expect, it } from "vitest";
import { loadReviewInventory, parseReviewInventory } from "./reviewInventory";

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
    expect(parseReviewInventory({ ...inventory, entries: [{ ...entry, candidateProfiles: ["x4-classic"] }] }).entries[0]?.candidateProfiles).toEqual(["x4-classic"]);
  });

  it("rejects inventory that enables publication, installation, invalid paths or unknown profiles", () => {
    expect(() => parseReviewInventory({ ...inventory, productionPublicationEnabled: true })).toThrow(/review-only/i);
    expect(() => parseReviewInventory({ ...inventory, directInstallationEnabled: true })).toThrow(/review-only/i);
    expect(() => parseReviewInventory({ ...inventory, entries: [{ ...entry, path: "../secret" }] })).toThrow(/metadata validation/i);
    expect(() => parseReviewInventory({ ...inventory, entries: [{ ...entry, candidateProfiles: ["s3"] }] })).toThrow(/metadata validation/i);
  });

  it("retains per-size bitmap and native-style metadata with bounds", () => {
    const bitmap = { ...entry, kind: "bitmap-font", path: "fonts/bitmap/Extra/Extra_8.cpfont", family: "Extra", pointSize: 8, styles: ["regular", "bold"] };
    const parsed = parseReviewInventory({ ...inventory, entries: [bitmap] });
    expect(parsed.entries[0]).toMatchObject({ family: "Extra", pointSize: 8, styles: ["regular", "bold"] });
    expect(() => parseReviewInventory({ ...inventory, entries: [{ ...bitmap, pointSize: 129 }] })).toThrow(/metadata validation/i);
    expect(() => parseReviewInventory({ ...inventory, entries: [{ ...bitmap, styles: "regular" }] })).toThrow(/metadata validation/i);
  });

  it("accepts an empty or populated dictionary class without claiming package readiness", () => {
    const dictionary = { ...entry, kind: "dictionary", path: "dictionaries/english-basic.zip", format: "stardict-zip-v1" };
    expect(parseReviewInventory({ ...inventory, entries: [dictionary] }).entries[0]).toMatchObject({ kind: "dictionary", status: "review-only" });
    expect(parseReviewInventory({ ...inventory, entries: [] }).entries).toEqual([]);
  });

  it("loads bounded pinned metadata without credentials or resource downloads", async () => {
    let requested = "";
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
      requested = String(input);
      expect(init?.credentials).toBe("omit");
      return new Response(JSON.stringify(inventory), { status: 200 });
    };
    const loaded = await loadReviewInventory(fetcher as typeof fetch);
    expect(requested).toContain("/5fa605e48f6ddabed12b2c24d6c6ad4623293ae6/");
    expect(loaded.entries).toHaveLength(1);
    expect(loaded.sourceState).toBe("network");
  });

  it("rejects duplicate fields from the canonical inventory response", async () => {
    const duplicate = JSON.stringify(inventory).replace('"schema":"nooir-review-inventory-v1"', '"schema":"nooir-review-inventory-v1","schema":"nooir-review-inventory-v1"');
    await expect(loadReviewInventory(async () => new Response(duplicate, { status: 200 }) as Response, null)).rejects.toThrow(/repeats an object field/i);
  });

  it("falls back to validated metadata only after network loss", async () => {
    const values = new Map<string, string>();
    const cache = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    const online = await loadReviewInventory(async () => new Response(JSON.stringify(inventory), { status: 200 }) as Response, cache);
    expect(online.sourceState).toBe("network");
    const offline = await loadReviewInventory(async () => { throw new TypeError("offline"); }, cache);
    expect(offline.sourceState).toBe("offline-cache");
    expect(offline.entries).toHaveLength(1);
  });

  it("does not use corrupt or oversized cached review metadata", async () => {
    const cache = { getItem: () => "{bad json", setItem: () => undefined };
    await expect(loadReviewInventory(async () => { throw new TypeError("offline"); }, cache)).rejects.toThrow(/offline/);
    await expect(loadReviewInventory(async () => new Response("{bad json", { status: 200 }) as Response, cache)).rejects.toThrow(/valid JSON/i);
  });
});
