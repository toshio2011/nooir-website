import type { DeviceId } from "../deviceCatalog";

export type ResourceCategory = "language" | "hyphenation" | "font" | "offline-bundle";
export type NooirResource = {
  id: string;
  title: string;
  category: ResourceCategory;
  version: string;
  compatibleDeviceIds: DeviceId[];
  compatibleFirmware: string[];
  size: number;
  sha256: string;
  assetPath: string;
  license: string;
  instructions: string[];
};
export type ResourceCatalog = {
  schemaVersion: 1;
  catalogVersion: string;
  publishedAt: string;
  resources: NooirResource[];
};

const deviceIds: DeviceId[] = ["x3", "x4", "x4pro", "x4classic", "picco"];
const categories: ResourceCategory[] = ["language", "hyphenation", "font", "offline-bundle"];
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max = 500): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;

/** Validate website delivery metadata. Pack bytes and pack formats remain C3-owned opaque assets. */
export function parseResourceCatalog(value: unknown, resourcesRoot: string): ResourceCatalog {
  if (!isRecord(value) || value.schemaVersion !== 1 ||
      !isText(value.catalogVersion, 40) || !/^\d+\.\d+\.\d+$/.test(String(value.catalogVersion)) ||
      !isText(value.publishedAt, 40) || Number.isNaN(Date.parse(String(value.publishedAt))) ||
      !Array.isArray(value.resources) || value.resources.length > 200) {
    throw new Error("Resource catalog metadata is invalid.");
  }
  const root = new URL(resourcesRoot);
  if (!root.pathname.endsWith("/resources/")) throw new Error("Resource catalog root is invalid.");
  const seen = new Set<string>();
  const resources = value.resources.map((raw): NooirResource => {
    if (!isRecord(raw) || !isText(raw.id, 80) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw.id) ||
        !isText(raw.title, 120) || !categories.includes(raw.category as ResourceCategory) ||
        !isText(raw.version, 40) || !/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(raw.version) ||
        !Array.isArray(raw.compatibleDeviceIds) || raw.compatibleDeviceIds.length === 0 || !raw.compatibleDeviceIds.every((id) => deviceIds.includes(id as DeviceId)) ||
        !Array.isArray(raw.compatibleFirmware) || raw.compatibleFirmware.length === 0 || !raw.compatibleFirmware.every((tag) => isText(tag, 80)) ||
        !Number.isSafeInteger(raw.size) || Number(raw.size) < 1 || Number(raw.size) > 128 * 1024 * 1024 ||
        typeof raw.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(raw.sha256) ||
        !isText(raw.assetPath, 240) || !/^[a-zA-Z0-9._/-]+$/.test(raw.assetPath) ||
        raw.assetPath.startsWith("/") || raw.assetPath.split("/").some((part) => part === "." || part === "..") ||
        !isText(raw.license, 240) || !Array.isArray(raw.instructions) || raw.instructions.length === 0 || raw.instructions.length > 20 ||
        !raw.instructions.every((line) => isText(line, 800))) {
      throw new Error("Resource catalog contains an invalid or incomplete package entry.");
    }
    const pathParts = raw.assetPath.split("/");
    if (pathParts.length !== 4 || pathParts[0] !== raw.category || pathParts[1] !== raw.id || pathParts[2] !== raw.version || !pathParts[3]) {
      throw new Error("Resource asset path must include its matching category, id and immutable version.");
    }
    const identity = `${raw.id}@${raw.version}`;
    if (seen.has(identity)) throw new Error("Resource catalog repeats a package version.");
    seen.add(identity);
    const asset = new URL(`packs/${raw.assetPath}`, root);
    if (asset.origin !== root.origin || !asset.pathname.startsWith(new URL("packs/", root).pathname) || asset.search || asset.hash) {
      throw new Error("Resource asset URL must remain under the versioned same-origin pack directory.");
    }
    return {
      id: raw.id,
      title: raw.title,
      category: raw.category as ResourceCategory,
      version: raw.version,
      compatibleDeviceIds: raw.compatibleDeviceIds as DeviceId[],
      compatibleFirmware: raw.compatibleFirmware as string[],
      size: Number(raw.size),
      sha256: raw.sha256.toLowerCase(),
      assetPath: raw.assetPath,
      license: raw.license,
      instructions: raw.instructions as string[],
    };
  });
  return {
    schemaVersion: 1,
    catalogVersion: value.catalogVersion,
    publishedAt: value.publishedAt,
    resources,
  };
}

export async function loadResourceCatalog(fetcher: typeof fetch = fetch): Promise<ResourceCatalog> {
  const base = new URL(import.meta.env.BASE_URL, globalThis.location?.origin ?? "https://nooir.invalid");
  const root = new URL("resources/", base);
  const response = await fetcher(new URL("catalog.v1.json", root), { credentials: "omit", cache: "no-cache" });
  if (!response.ok) throw new Error(`Nooir resource catalog request failed (${response.status}).`);
  const value: unknown = await response.json();
  return parseResourceCatalog(value, root.toString());
}
