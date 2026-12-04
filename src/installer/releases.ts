import { releaseFilenameByDevice, type DeviceId } from "../deviceCatalog";
import { RELEASE_MANIFEST_ASSET, RELEASE_REPOSITORY } from "./trust";
import { verifyArtifactBytes, verifySignedManifest, type ReleaseArtifact, type VerifiedReleaseManifest } from "./manifest";

const API_ROOT = "https://api.github.com/repos/toshio2011/folio-nooir";
const RELEASE_DOWNLOAD_ROOT = "https://github.com/toshio2011/folio-nooir/releases/download/";

export type ReleaseAsset = { id: number; name: string; size: number; browser_download_url: string; digest?: string | null };
export type PublicRelease = {
  id: number;
  tag_name: string;
  name: string;
  prerelease: boolean;
  published_at: string;
  html_url: string;
  body: string;
  assets: ReleaseAsset[];
};

export type VerifiedRelease = { release: PublicRelease; manifest: VerifiedReleaseManifest };

export async function loadReleaseNotes(fetcher: typeof fetch = fetch): Promise<PublicRelease[]> {
  const response = await fetcher(`${API_ROOT}/releases?per_page=20`, {
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GitHub release request failed (${response.status}).`);
  const body: unknown = await response.json();
  if (!Array.isArray(body)) throw new Error("GitHub returned an unexpected release list.");
  return body.filter(isPublicRelease).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}

function isPublicRelease(value: unknown): value is PublicRelease {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return Number.isSafeInteger(row.id) && typeof row.tag_name === "string" &&
    typeof row.name === "string" && typeof row.prerelease === "boolean" &&
    typeof row.published_at === "string" && typeof row.html_url === "string" &&
    typeof row.body === "string" && Array.isArray(row.assets) && row.assets.every(isReleaseAsset);
}

function isReleaseAsset(value: unknown): value is ReleaseAsset {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return Number.isSafeInteger(row.id) && typeof row.name === "string" &&
    Number.isSafeInteger(row.size) && typeof row.browser_download_url === "string" &&
    (row.digest === undefined || row.digest === null || typeof row.digest === "string");
}

function officialReleaseAsset(release: PublicRelease, name: string): ReleaseAsset | undefined {
  const asset = release.assets.find((item) => item.name === name);
  if (!asset || !Number.isSafeInteger(asset.size) || asset.size <= 0) return undefined;
  try {
    const url = new URL(asset.browser_download_url);
    const expected = `/toshio2011/folio-nooir/releases/download/${encodeURIComponent(release.tag_name)}/${name}`;
    if (url.origin !== "https://github.com" || url.pathname !== expected || url.search || url.hash || url.username || url.password) return undefined;
  } catch { return undefined; }
  return asset;
}

/** Public GitHub release link for manual save-and-verify workflows. */
export function findManualFirmwareAsset(release: PublicRelease, deviceId: DeviceId): ReleaseAsset | undefined {
  return officialReleaseAsset(release, releaseFilenameByDevice[deviceId]);
}

export function findReleaseChecksumAsset(release: PublicRelease): ReleaseAsset | undefined {
  return officialReleaseAsset(release, "SHA256SUMS.txt");
}

export async function verifyReleaseManifest(release: PublicRelease, fetcher: typeof fetch = fetch): Promise<VerifiedRelease> {
  const asset = release.assets.find((item) => item.name === RELEASE_MANIFEST_ASSET);
  if (!asset) throw new Error(`Release ${release.tag_name} does not contain the signed ${RELEASE_MANIFEST_ASSET} asset.`);
  const url = new URL(asset.browser_download_url);
  if (url.origin !== "https://github.com" || !url.pathname.startsWith(`/toshio2011/folio-nooir/releases/download/${encodeURIComponent(release.tag_name)}/`)) {
    throw new Error("Release manifest URL does not belong to the selected official GitHub release.");
  }
  const response = await fetcher(asset.browser_download_url, { credentials: "omit", cache: "no-store" });
  if (!response.ok) throw new Error(`Could not read signed manifest (${response.status}).`);
  const raw = await response.text();
  const manifest = await verifySignedManifest(raw, { repository: RELEASE_REPOSITORY, tag: release.tag_name });
  if (manifest.payload.channel !== (release.prerelease ? "beta" : "stable")) {
    throw new Error("GitHub release and signed manifest channels disagree.");
  }
  return { release, manifest };
}

export function findManifestArtifact(verified: VerifiedRelease, deviceId: DeviceId): ReleaseArtifact | undefined {
  const canonicalName = releaseFilenameByDevice[deviceId];
  return verified.manifest.payload.artifacts.find((artifact) => artifact.deviceId === deviceId && artifact.filename === canonicalName);
}

export async function downloadVerifiedArtifact(
  verified: VerifiedRelease,
  artifact: ReleaseArtifact,
  fetcher: typeof fetch = fetch,
): Promise<Uint8Array> {
  const apiAsset = verified.release.assets.find((asset) => asset.name === artifact.filename);
  if (!apiAsset) throw new Error("Firmware file is missing from the selected release.");
  const expectedUrl = `${RELEASE_DOWNLOAD_ROOT}${encodeURIComponent(verified.release.tag_name)}/${artifact.filename}`;
  if (apiAsset.browser_download_url !== expectedUrl) throw new Error("Firmware URL does not match the signed release filename.");
  const response = await fetcher(apiAsset.browser_download_url, { credentials: "omit", cache: "no-store" });
  if (!response.ok) throw new Error(`Firmware download failed (${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  await verifyArtifactBytes(artifact, bytes);
  return bytes;
}

