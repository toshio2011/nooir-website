import { parseJsonNoDuplicateKeys } from "../devices/canonicalJson";
import { readBoundedUtf8 } from "./readBoundedUtf8";

export const folioReviewInventoryUrl =
  "https://raw.githubusercontent.com/toshio2011/folio-nooir/5fa605e48f6ddabed12b2c24d6c6ad4623293ae6/resources/catalogs/review/inventory.json";
export const folioReviewInventoryCacheKey = "nooir:folio-resource-review:5fa605e48f6ddabed12b2c24d6c6ad4623293ae6";

export type ReviewResource = {
  kind: string;
  path: string;
  bytes: number;
  sha256: string;
  status: "review-only";
  candidateProfiles: string[];
  format: string;
  family?: string;
  pointSize?: number;
  style?: string;
  styles?: string[];
  variableFont?: boolean;
};

export type ReviewInventory = { entries: ReviewResource[] };
export type LoadedReviewInventory = ReviewInventory & { sourceState: "network" | "offline-cache" };

const allowedKinds = new Set(["translation", "hyphenation", "bitmap-font", "native-font", "dictionary", "license"]);
const allowedProfiles = new Set(["x3", "x4", "x4-pro", "x4-classic", "picco"]);
const hashPattern = /^[a-f0-9]{64}$/;

/** Parse the pinned Folio review inventory. This is discovery metadata only, never a download manifest. */
export function parseReviewInventory(value: unknown): ReviewInventory {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Folio resource inventory.");
  const root = value as Record<string, unknown>;
  if (root.schema !== "nooir-review-inventory-v1" || root.status !== "unsigned-review-only" ||
      root.productionPublicationEnabled !== false || root.directInstallationEnabled !== false ||
      !Array.isArray(root.entries) || root.entries.length > 256) {
    throw new Error("Folio inventory is not the expected review-only catalog.");
  }
  const entries = root.entries.map((item): ReviewResource => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Invalid resource inventory entry.");
    const entry = item as Record<string, unknown>;
    if (typeof entry.kind !== "string" || !allowedKinds.has(entry.kind) || typeof entry.path !== "string" ||
        entry.path.startsWith("/") || entry.path.split("/").some((part) => !part || part === "." || part === "..") ||
        !Number.isSafeInteger(entry.bytes) || Number(entry.bytes) < 1 ||
        typeof entry.sha256 !== "string" || !hashPattern.test(entry.sha256) || entry.status !== "review-only" ||
        !Array.isArray(entry.candidateProfiles) || entry.candidateProfiles.some((profile) => typeof profile !== "string" || !allowedProfiles.has(profile)) ||
        typeof entry.format !== "string" || ("family" in entry && (typeof entry.family !== "string" || entry.family.length < 1 || entry.family.length > 80)) ||
        ("pointSize" in entry && (!Number.isSafeInteger(entry.pointSize) || Number(entry.pointSize) < 1 || Number(entry.pointSize) > 128)) ||
        ("style" in entry && (typeof entry.style !== "string" || entry.style.length < 1 || entry.style.length > 64)) ||
        ("styles" in entry && (!Array.isArray(entry.styles) || entry.styles.length > 32 || entry.styles.some((style) => typeof style !== "string" || style.length < 1 || style.length > 64))) ||
        ("variableFont" in entry && typeof entry.variableFont !== "boolean")) {
      throw new Error("Folio inventory entry failed review metadata validation.");
    }
    return {
      kind: entry.kind,
      path: entry.path,
      bytes: Number(entry.bytes),
      sha256: entry.sha256,
      status: "review-only",
      candidateProfiles: entry.candidateProfiles as string[],
      format: entry.format,
      ...(typeof entry.family === "string" ? { family: entry.family } : {}),
      ...(typeof entry.pointSize === "number" ? { pointSize: entry.pointSize } : {}),
      ...(typeof entry.style === "string" ? { style: entry.style } : {}),
      ...(Array.isArray(entry.styles) ? { styles: entry.styles as string[] } : {}),
      ...(typeof entry.variableFont === "boolean" ? { variableFont: entry.variableFont } : {}),
    };
  });
  return { entries };
}

export async function loadReviewInventory(fetcher: typeof fetch = fetch, cache?: Pick<Storage, "getItem" | "setItem"> | null): Promise<LoadedReviewInventory> {
  let storage = cache ?? null;
  if (cache === undefined) {
    try { if (typeof localStorage !== "undefined") storage = localStorage; } catch { /* Private browsing may deny storage access. */ }
  }
  let networkError: unknown;
  let response: Response | undefined;
  try {
    response = await fetcher(folioReviewInventoryUrl, { credentials: "omit", cache: "force-cache" });
  } catch (error) {
    networkError = error;
  }
  if (response && !response.ok) networkError = new Error(`Folio review inventory request failed (${response.status}).`);
  if (response?.ok) {
    const text = await readBoundedUtf8(response, 128 * 1024, "Folio review inventory");
    let value: unknown;
    try { value = parseJsonNoDuplicateKeys(text); } catch { throw new Error("Folio review inventory is not valid JSON/UTF-8 or repeats an object field."); }
    const inventory = parseReviewInventory(value);
    try { storage?.setItem(folioReviewInventoryCacheKey, text); } catch { /* Browser storage may be disabled or full. */ }
    return { ...inventory, sourceState: "network" };
  }
  try {
    const cached = storage?.getItem(folioReviewInventoryCacheKey);
    if (cached && new TextEncoder().encode(cached).byteLength <= 128 * 1024) {
      return { ...parseReviewInventory(parseJsonNoDuplicateKeys(cached)), sourceState: "offline-cache" };
    }
  } catch { /* Invalid or inaccessible cached data is ignored. */ }
  throw networkError;
}
