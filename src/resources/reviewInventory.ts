export const folioReviewInventoryUrl =
  "https://raw.githubusercontent.com/toshio2011/folio-nooir/5c088a759a51152e30c83a3867ce97dc0eb3f333/resources/catalogs/review/inventory.json";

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

export async function loadReviewInventory(fetcher: typeof fetch = fetch): Promise<ReviewInventory> {
  const response = await fetcher(folioReviewInventoryUrl, { credentials: "omit", cache: "force-cache" });
  if (!response.ok) throw new Error(`Folio review inventory request failed (${response.status}).`);
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > 128 * 1024) throw new Error("Folio review inventory exceeds its size limit.");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("Folio review inventory is not valid JSON."); }
  return parseReviewInventory(value);
}

export function profileHintForWebsiteDevice(deviceId: string): string {
  return deviceId === "x4pro" ? "x4-pro" : deviceId === "x4classic" ? "x4-classic" : deviceId;
}

export function candidateEntriesForDevice(inventory: ReviewInventory, deviceId: string): ReviewResource[] {
  const hint = profileHintForWebsiteDevice(deviceId);
  return inventory.entries.filter((entry) => entry.candidateProfiles.includes(hint));
}
