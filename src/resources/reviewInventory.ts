export const folioReviewInventoryUrl =
  "https://raw.githubusercontent.com/toshio2011/folio-nooir/5c088a759a51152e30c83a3867ce97dc0eb3f333/resources/catalogs/review/inventory.json";
export const folioReviewInventoryCacheKey = "nooir:folio-resource-review:5c088a759a51152e30c83a3867ce97dc0eb3f333";

export type ReviewResource = {
  kind: string;
  path: string;
  bytes: number;
  sha256: string;
  status: "review-only";
  candidateProfiles: string[];
  format: string;
};

export type ReviewInventory = { entries: ReviewResource[] };
export type LoadedReviewInventory = ReviewInventory & { sourceState: "network" | "offline-cache" };

const allowedKinds = new Set(["translation", "hyphenation", "bitmap-font", "native-font", "license"]);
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
        typeof entry.format !== "string") {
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
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > 128 * 1024) throw new Error("Folio review inventory exceeds its size limit.");
    let value: unknown;
    try { value = JSON.parse(text); } catch { throw new Error("Folio review inventory is not valid JSON."); }
    const inventory = parseReviewInventory(value);
    try { storage?.setItem(folioReviewInventoryCacheKey, text); } catch { /* Browser storage may be disabled or full. */ }
    return { ...inventory, sourceState: "network" };
  }
  try {
    const cached = storage?.getItem(folioReviewInventoryCacheKey);
    if (cached && new TextEncoder().encode(cached).byteLength <= 128 * 1024) {
      return { ...parseReviewInventory(JSON.parse(cached)), sourceState: "offline-cache" };
    }
  } catch { /* Invalid or inaccessible cached data is ignored. */ }
  throw networkError;
}
