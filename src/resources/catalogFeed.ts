import { folioReviewInventoryUrl, loadReviewInventory, type LoadedReviewInventory, type ReviewInventory, type ReviewResource } from "./reviewInventory";
import type { DeviceId } from "../deviceCatalog";

/** Stable UI model so the display can switch data sources without changing its layout. */
export type WebsiteCatalogEntry = {
  kind: string;
  path: string;
  bytes: number;
  sha256: string;
  format: string;
  profiles: string[];
  compatibility: "candidate-hint" | "not-qualified" | "validated";
  manualDownloadUrl?: string;
  family?: string;
  pointSize?: number;
  style?: string;
  styles?: string[];
  variableFont?: boolean;
};

export type WebsiteCatalogFeed = {
  status: "review-only" | "approved";
  revision: string;
  sourceUrl: string;
  sourceState: "network" | "offline-cache";
  entries: WebsiteCatalogEntry[];
  manualDownloadsEnabled: boolean;
};

export const folioCatalogSourceRevision = "5fa605e48f6ddabed12b2c24d6c6ad4623293ae6";
export const folioResourceContractUrl = `https://github.com/toshio2011/folio-nooir/blob/${folioCatalogSourceRevision}/resources/catalogs/README.md`;
export const folioReviewInventoryPageUrl = `https://github.com/toshio2011/folio-nooir/blob/${folioCatalogSourceRevision}/resources/catalogs/review/inventory.json`;

function reviewEntry(entry: ReviewResource): WebsiteCatalogEntry {
  return {
    kind: entry.kind,
    path: entry.path,
    bytes: entry.bytes,
    sha256: entry.sha256,
    format: entry.format,
    profiles: entry.candidateProfiles,
    compatibility: entry.candidateProfiles.length ? "candidate-hint" : "not-qualified",
    ...(entry.family ? { family: entry.family } : {}),
    ...(entry.pointSize !== undefined ? { pointSize: entry.pointSize } : {}),
    ...(entry.style ? { style: entry.style } : {}),
    ...(entry.styles ? { styles: entry.styles } : {}),
    ...(entry.variableFont !== undefined ? { variableFont: entry.variableFont } : {}),
  };
}

export function reviewInventoryToWebsiteFeed(inventory: ReviewInventory & Partial<Pick<LoadedReviewInventory, "sourceState">>): WebsiteCatalogFeed {
  return {
    status: "review-only",
    revision: folioCatalogSourceRevision,
    sourceUrl: folioReviewInventoryUrl,
    sourceState: inventory.sourceState ?? "network",
    entries: inventory.entries.map(reviewEntry),
    manualDownloadsEnabled: false,
  };
}

export function entriesForWebsiteProfile(feed: WebsiteCatalogFeed, profileId: DeviceId): WebsiteCatalogEntry[] {
  const profile = folioProfileForWebsiteDevice(profileId);
  return feed.entries.filter((entry) => entry.profiles.includes(profile) &&
    (feed.status === "review-only" ? entry.compatibility === "candidate-hint" : entry.compatibility === "validated"));
}

const folioProfileIds: Record<DeviceId, string> = {
  x3: "x3", x4: "x4", x4pro: "x4-pro", x4classic: "x4-classic", picco: "picco",
};

export function folioProfileForWebsiteDevice(profileId: DeviceId): string { return folioProfileIds[profileId]; }

export type FontFamilyGroup = { kind: "bitmap-font" | "native-font"; family: string; entries: WebsiteCatalogEntry[] };

export function groupFontFamilies(feed: WebsiteCatalogFeed): FontFamilyGroup[] {
  const groups = new Map<string, FontFamilyGroup>();
  for (const entry of feed.entries) {
    if ((entry.kind !== "bitmap-font" && entry.kind !== "native-font") || !entry.family) continue;
    const key = `${entry.kind}\0${entry.family}`;
    const group = groups.get(key) ?? { kind: entry.kind, family: entry.family, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      entries: [...group.entries].sort((a, b) => group.kind === "bitmap-font"
        ? (a.pointSize ?? Number.MAX_SAFE_INTEGER) - (b.pointSize ?? Number.MAX_SAFE_INTEGER) || a.path.localeCompare(b.path)
        : (a.style ?? a.path).localeCompare(b.style ?? b.path) || a.path.localeCompare(b.path)),
    }))
    .sort((a, b) => a.family.localeCompare(b.family) || a.kind.localeCompare(b.kind));
}

/** Current provider is Folio's pinned review inventory; approved catalog loading stays gated on Master's contract. */
export async function loadWebsiteCatalogFeed(fetcher: typeof fetch = fetch): Promise<WebsiteCatalogFeed> {
  return reviewInventoryToWebsiteFeed(await loadReviewInventory(fetcher));
}
