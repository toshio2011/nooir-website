export type ResourceKind = "hyphenation" | "translation";
export type ResourceChannel = "stable" | "rc";
export type ResourceEntry = {
  code: string;
  name?: string;
  bytes: number;
  sha256: string;
  previous?: string;
  assetPath: string;
};
export type ResourceCatalog = {
  schema: 1;
  kind: ResourceKind;
  channel: ResourceChannel;
  revision: string;
  format: 1;
  requires: 0;
  notices: "notices.json";
  sources: "sources.json";
  source?: string;
  keyset?: string;
  entries: ResourceEntry[];
  catalogPath: string;
};

export type CatalogOptions = {
  kind: ResourceKind;
  channel: ResourceChannel;
  resourcesRoot: string;
  /** Translation discovery is scoped to the exact firmware template/keyset route. */
  source?: string;
  keyset?: string;
  finnishSupplement?: boolean;
};

// Updated to the C3 resource-workstream follow-up: generated candidate set is
// de/es/fi/fr/it/pl/ru/sv/uk. The legacy one-entry Finnish route is retained.
const allowedHyphenationCodes = new Set(["de", "es", "fi", "fr", "it", "pl", "ru", "sv", "uk"]);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isHash = (value: unknown, chars: number): value is string => typeof value === "string" && new RegExp(`^[a-f0-9]{${chars}}$`).test(value);
const encoder = new TextEncoder();

function skipSpace(text: string, from: number): number {
  while (from < text.length && /\s/.test(text[from]!)) from++;
  return from;
}

/** JSON.parse accepts duplicate object members; C3's streaming parser rejects them. */
function assertNoDuplicateKeys(text: string): void {
  const objects: Array<Set<string> | null> = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "{") { objects.push(new Set()); continue; }
    if (ch === "[") { objects.push(null); continue; }
    if (ch === "}" || ch === "]") { objects.pop(); continue; }
    if (ch !== '"') continue;
    const start = i;
    i++;
    while (i < text.length) {
      if (text[i] === "\\") { i += 2; continue; }
      if (text[i] === '"') break;
      i++;
    }
    if (i >= text.length) return; // JSON.parse will report the truncated string.
    if (skipSpace(text, i + 1) >= text.length || text[skipSpace(text, i + 1)] !== ":") continue;
    const keys = objects.at(-1);
    if (!keys) continue;
    const key = JSON.parse(text.slice(start, i + 1)) as string;
    if (keys.has(key)) throw new Error("C3 resource catalog repeats an object field.");
    keys.add(key);
  }
}

function catalogRelativePath(options: CatalogOptions): string {
  if (options.kind === "hyphenation") {
    if (options.finnishSupplement) return `catalogs/${options.channel}/hyphenation/fi.json`;
    return `catalogs/${options.channel}/hyphenation.json`;
  }
  if (!isHash(options.source, 64) || !isHash(options.keyset, 64)) {
    throw new Error("The current Folio Nooir source and language keyset hashes are required for translation discovery.");
  }
  return `catalogs/${options.channel}/translation/${options.source}/${options.keyset}.json`;
}

function entryAssetPath(revision: string, kind: ResourceKind, sha256: string): string {
  return `snapshots/${revision}/${kind}/${sha256}.${kind === "hyphenation" ? "cphyph" : "yaml"}`;
}

/** Validate the version-1 AssetCatalog wire format from Folio Nooir C3. */
export function parseResourceCatalog(value: unknown, options: CatalogOptions): ResourceCatalog {
  const path = catalogRelativePath(options);
  const root = new URL(options.resourcesRoot);
  if (!root.pathname.endsWith("/resources/")) throw new Error("Nooir resources root is invalid.");
  if (!isRecord(value)) throw new Error("C3 resource catalog must be a JSON object.");
  const requiredRoot = ["schema", "kind", "channel", "revision", "format", "requires", "notices", "sources", "entries"];
  const allowedRoot = new Set([...requiredRoot, "source", "keyset"]);
  if (Object.keys(value).some((key) => !allowedRoot.has(key)) || requiredRoot.some((key) => !(key in value))) {
    throw new Error("C3 resource catalog has missing or unsupported root fields.");
  }
  if (value.schema !== 1 || value.format !== 1 || value.requires !== 0 || value.kind !== options.kind || value.channel !== options.channel ||
      !isHash(value.revision, 40) || value.notices !== "notices.json" || value.sources !== "sources.json" || !Array.isArray(value.entries)) {
    throw new Error("C3 resource catalog does not match the expected kind, channel or format.");
  }
  const translation = options.kind === "translation";
  if (translation) {
    if (!isHash(value.source, 64) || !isHash(value.keyset, 64) || value.source !== options.source || value.keyset !== options.keyset) {
      throw new Error("C3 translation source or ordered keyset does not match the requested firmware contract.");
    }
  } else if ("source" in value || "keyset" in value) {
    throw new Error("Hyphenation catalogs cannot declare translation compatibility fields.");
  }
  const maxEntries = translation ? 48 : options.finnishSupplement ? 1 : 9;
  if (value.entries.length > maxEntries) throw new Error("C3 resource catalog exceeds its entry limit.");
  const codes = new Set<string>();
  const entries = value.entries.map((raw): ResourceEntry => {
    if (!isRecord(raw)) throw new Error("C3 resource catalog entry must be an object.");
    const allowed = translation ? new Set(["code", "name", "bytes", "sha256", "previous"]) : new Set(["code", "bytes", "sha256", "previous"]);
    const required = translation ? ["code", "name", "bytes", "sha256"] : ["code", "bytes", "sha256"];
    if (Object.keys(raw).some((key) => !allowed.has(key)) || required.some((key) => !(key in raw))) {
      throw new Error("C3 resource catalog entry has missing or unsupported fields.");
    }
    if (typeof raw.code !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,30}$/.test(raw.code) || raw.code.toLowerCase() === "en" ||
        !Number.isSafeInteger(raw.bytes) || Number(raw.bytes) < 1 || Number(raw.bytes) > 262144 || !isHash(raw.sha256, 64) ||
        ("previous" in raw && !isHash(raw.previous, 64)) ||
        (translation && (typeof raw.name !== "string" || raw.name.length === 0 || encoder.encode(raw.name).length > 95))) {
      throw new Error("C3 resource catalog entry has an invalid code, size, checksum or label.");
    }
    if (options.kind === "hyphenation" && (options.finnishSupplement ? raw.code !== "fi" : !allowedHyphenationCodes.has(raw.code))) {
      throw new Error("C3 hyphenation catalog contains an unsupported code.");
    }
    if (typeof raw.previous === "string" && raw.previous === raw.sha256) throw new Error("C3 resource entry previous hash duplicates the current hash.");
    const folded = raw.code.toLowerCase();
    if (codes.has(folded)) throw new Error("C3 resource catalog repeats or case-collides a language code.");
    codes.add(folded);
    return {
      code: raw.code,
      ...(typeof raw.name === "string" ? { name: raw.name } : {}),
      bytes: Number(raw.bytes), sha256: raw.sha256 as string,
      ...(typeof raw.previous === "string" ? { previous: raw.previous } : {}),
      assetPath: entryAssetPath(value.revision as string, options.kind, raw.sha256 as string),
    };
  });
  return {
    schema: 1, kind: options.kind, channel: options.channel, revision: value.revision,
    format: 1, requires: 0, notices: "notices.json", sources: "sources.json",
    ...(translation ? { source: value.source as string, keyset: value.keyset as string } : {}),
    entries, catalogPath: path,
  };
}

export async function loadResourceCatalog(options: CatalogOptions, fetcher: typeof fetch = fetch): Promise<ResourceCatalog | null> {
  const base = new URL(import.meta.env.BASE_URL, globalThis.location?.origin ?? "https://nooir.invalid");
  const root = new URL("resources/", base);
  const url = new URL(catalogRelativePath(options), root);
  const response = await fetcher(url, { credentials: "omit", cache: "no-cache" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`C3 resource catalog request failed (${response.status}).`);
  const text = await response.text();
  if (encoder.encode(text).length > 8192) throw new Error("C3 resource catalog exceeds its 8 KiB limit.");
  assertNoDuplicateKeys(text);
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("C3 resource catalog is not valid UTF-8 JSON."); }
  return parseResourceCatalog(value, { ...options, resourcesRoot: root.toString() });
}

export function resourceAssetUrl(resource: ResourceEntry, resourcesRoot: string): string {
  const root = new URL(resourcesRoot);
  const asset = new URL(resource.assetPath, root);
  if (asset.origin !== root.origin || !asset.pathname.startsWith(new URL("snapshots/", root).pathname) || asset.search || asset.hash) {
    throw new Error("C3 resource asset URL must remain under the same-origin immutable snapshot path.");
  }
  return asset.toString();
}
