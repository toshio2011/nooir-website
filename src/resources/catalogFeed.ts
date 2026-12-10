import { folioReviewInventoryUrl, loadReviewInventory, type LoadedReviewInventory, type ReviewInventory, type ReviewResource } from "./reviewInventory";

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
};

export type WebsiteCatalogFeed = {
  status: "review-only" | "approved";
  revision: string;
  sourceUrl: string;
  sourceState: "network" | "offline-cache";
  entries: WebsiteCatalogEntry[];
  manualDownloadsEnabled: boolean;
};

const reviewRevision = "5c088a759a51152e30c83a3867ce97dc0eb3f333";

function reviewEntry(entry: ReviewResource): WebsiteCatalogEntry {
  return {
    kind: entry.kind,
    path: entry.path,
    bytes: entry.bytes,
    sha256: entry.sha256,
    format: entry.format,
    profiles: entry.candidateProfiles,
    compatibility: entry.candidateProfiles.length ? "candidate-hint" : "not-qualified",
  };
}

export function reviewInventoryToWebsiteFeed(inventory: ReviewInventory & Partial<Pick<LoadedReviewInventory, "sourceState">>): WebsiteCatalogFeed {
  return {
    status: "review-only",
    revision: reviewRevision,
    sourceUrl: folioReviewInventoryUrl,
    sourceState: inventory.sourceState ?? "network",
    entries: inventory.entries.map(reviewEntry),
    manualDownloadsEnabled: false,
  };
}

export function entriesForWebsiteProfile(feed: WebsiteCatalogFeed, profileId: string): WebsiteCatalogEntry[] {
  const profile = folioProfileForWebsiteDevice(profileId);
  return feed.entries.filter((entry) => entry.profiles.includes(profile) &&
    (feed.status === "review-only" ? entry.compatibility === "candidate-hint" : entry.compatibility === "validated"));
}

export function folioProfileForWebsiteDevice(profileId: string): string {
  return profileId === "x4pro" ? "x4-pro" : profileId === "x4classic" ? "x4-classic" : profileId;
}

/** Current provider is Folio's pinned review inventory; approved catalog loading stays gated on Master's contract. */
export async function loadWebsiteCatalogFeed(fetcher: typeof fetch = fetch): Promise<WebsiteCatalogFeed> {
  return reviewInventoryToWebsiteFeed(await loadReviewInventory(fetcher));
}
