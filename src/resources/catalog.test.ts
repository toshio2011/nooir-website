import { describe, expect, it } from "vitest";
import { loadResourceCatalog, parseResourceCatalog, resourceAssetUrl } from "./catalog";

const root = "https://nooir.example/nooir-website/resources/";
const revision = "6435493600de5e54a0ab823d884b4d76591bab75";
const sha = "a".repeat(64);
const hyphenation = {
  schema: 1, kind: "hyphenation", channel: "stable", revision, format: 1, requires: 0,
  notices: "notices.json", sources: "sources.json",
  entries: [{ code: "fr", bytes: 240, sha256: sha }],
};
const translationSource = "b".repeat(64), keyset = "c".repeat(64);
const translation = {
  schema: 1, kind: "translation", channel: "stable", revision, format: 1, requires: 0,
  notices: "notices.json", sources: "sources.json", source: translationSource, keyset,
  entries: [{ code: "FR", name: "Français", bytes: 245, sha256: sha }],
};

describe("Folio Nooir C3 AssetCatalog v1 distribution", () => {
  it("uses C3 hyphenation codes, immutable revision/hash paths, and exact fields", () => {
    const catalog = parseResourceCatalog(hyphenation, { kind: "hyphenation", channel: "stable", resourcesRoot: root });
    expect(catalog).toMatchObject({
      kind: "hyphenation", channel: "stable", revision,
      catalogPath: "catalogs/stable/hyphenation.json",
    });
    expect(catalog.entries[0]?.assetPath).toBe(`snapshots/${revision}/hyphenation/${sha}.cphyph`);
    expect(resourceAssetUrl(catalog.entries[0]!, root)).toBe(`https://nooir.example/nooir-website/resources/snapshots/${revision}/hyphenation/${sha}.cphyph`);
  });

  it("requires the exact translation source and ordered keyset contract", () => {
    const catalog = parseResourceCatalog(translation, {
      kind: "translation", channel: "stable", source: translationSource, keyset, resourcesRoot: root,
    });
    expect(catalog.catalogPath).toBe(`catalogs/stable/translation/${translationSource}/${keyset}.json`);
    expect(catalog.entries[0]?.assetPath).toBe(`snapshots/${revision}/translation/${sha}.yaml`);
    expect(() => parseResourceCatalog(translation, {
      kind: "translation", channel: "stable", source: "d".repeat(64), keyset, resourcesRoot: root,
    })).toThrow(/source or ordered keyset/i);
  });

  it("accepts the exact nine CPHY codes with Finnish in-band and rejects Portuguese", () => {
    const codes = ["de", "es", "fi", "fr", "it", "pl", "ru", "sv", "uk"];
    const entries = codes.map((code, index) => ({ code, bytes: index + 1, sha256: String(index + 1).repeat(64) }));
    const value = { ...hyphenation, entries };
    expect(parseResourceCatalog(value, { kind: "hyphenation", channel: "stable", resourcesRoot: root }).entries.map((entry) => entry.code)).toEqual(codes);
    const finnishSupplement = { ...hyphenation, entries: [{ code: "fi", bytes: 1, sha256: sha }] };
    const parsedSupplement = parseResourceCatalog(finnishSupplement, {
      kind: "hyphenation", channel: "stable", finnishSupplement: true, resourcesRoot: root,
    });
    expect(parsedSupplement.catalogPath).toBe("catalogs/stable/hyphenation/fi.json");
    expect(parsedSupplement.entries[0]?.code).toBe("fi");
    const stalePt = { ...hyphenation, entries: [{ code: "pt", bytes: 1, sha256: sha }] };
    expect(() => parseResourceCatalog(stalePt, { kind: "hyphenation", channel: "stable", resourcesRoot: root })).toThrow(/unsupported code/i);
    expect(() => parseResourceCatalog({ ...value, entries: [value.entries[0], value.entries[0]] }, {
      kind: "hyphenation", channel: "stable", finnishSupplement: true, resourcesRoot: root,
    })).toThrow(/entry limit/i);
  });

  it("rejects unsigned manifest data that violates C3 bounds or source identities", () => {
    expect(() => parseResourceCatalog({ ...hyphenation, requires: 1 }, { kind: "hyphenation", channel: "stable", resourcesRoot: root })).toThrow(/does not match/i);
    expect(() => parseResourceCatalog({ ...hyphenation, entries: [{ ...hyphenation.entries[0], bytes: 262145 }] }, { kind: "hyphenation", channel: "stable", resourcesRoot: root })).toThrow(/invalid code, size, checksum/i);
    expect(() => parseResourceCatalog({ ...hyphenation, entries: [{ ...hyphenation.entries[0], code: "en" }] }, { kind: "hyphenation", channel: "stable", resourcesRoot: root })).toThrow(/invalid code/i);
    expect(() => parseResourceCatalog({ ...hyphenation, entries: [hyphenation.entries[0], hyphenation.entries[0]] }, { kind: "hyphenation", channel: "stable", resourcesRoot: root })).toThrow(/case-collides/i);
    expect(() => parseResourceCatalog({ ...hyphenation, unreviewed: true }, { kind: "hyphenation", channel: "stable", resourcesRoot: root })).toThrow(/unsupported root fields/i);
    expect(() => parseResourceCatalog(hyphenation, { kind: "hyphenation", channel: "stable", resourcesRoot: "https://nooir.example/resources-old/" })).toThrow(/root is invalid/i);
    expect(() => resourceAssetUrl({ code: "fr", bytes: 1, sha256: sha, assetPath: "../outside" }, root)).toThrow(/immutable snapshot path/i);
  });

  it("rejects duplicate JSON fields as the C3 streaming parser does", async () => {
    const text = JSON.stringify(hyphenation).replace('"schema":1', '"schema":1,"schema":1');
    const fetcher = async () => new Response(text, { status: 200, headers: { "content-type": "application/json" } });
    await expect(loadResourceCatalog({ kind: "hyphenation", channel: "stable", resourcesRoot: root }, fetcher as typeof fetch))
      .rejects.toThrow(/repeats an object field/i);
  });

  it("loads catalogs from the configured immutable Folio root without falling back to Website-hosted copies", async () => {
    const canonicalRoot = "https://raw.githubusercontent.com/toshio2011/folio-nooir/0123456789abcdef0123456789abcdef01234567/resources/";
    let requested = "";
    const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
      requested = String(input);
      expect(init).toMatchObject({ credentials: "omit", cache: "no-cache", redirect: "error", referrerPolicy: "no-referrer" });
      return new Response(JSON.stringify(hyphenation), { status: 200 });
    };
    const catalog = await loadResourceCatalog({ kind: "hyphenation", channel: "stable", resourcesRoot: canonicalRoot }, fetcher as typeof fetch);
    expect(catalog?.entries).toHaveLength(1);
    expect(requested).toBe(`${canonicalRoot}catalogs/stable/hyphenation.json`);
  });
});
