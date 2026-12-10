/** Strict reader for the C3-provided Website v1 distribution draft. It does not authenticate or publish it. */
export type DistributionCategory = "language" | "hyphenation" | "offline-bundle";
export type DistributionDraftEntry = {
  id: string;
  title: string;
  category: DistributionCategory;
  version: string;
  compatibleDeviceIds: readonly string[];
  compatibleFirmware: readonly string[];
  size: number;
  sha256: string;
  assetPath: string;
  license: string;
  instructions: readonly string[];
  complete?: false;
};
export type DistributionDraft = { schemaVersion: 1; catalogVersion: string; publishedAt: string; resources: readonly DistributionDraftEntry[] };

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const hash = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const encoder = new TextEncoder();
const candidateDevices = ["x3", "x4"] as const;
const candidateFirmware = ["1.6.8-dev"] as const;

function exactSet(value: unknown, expected: readonly string[]): value is string[] {
  return Array.isArray(value) && value.length === expected.length && value.every((item, index) => item === expected[index]);
}

export function parseResourceDistributionDraft(value: unknown): DistributionDraft {
  if (!record(value) || Object.keys(value).sort().join(",") !== "catalogVersion,publishedAt,resources,schemaVersion" || value.schemaVersion !== 1 ||
      !text(value.catalogVersion, 64) || typeof value.publishedAt !== "string" || !Number.isFinite(Date.parse(value.publishedAt)) || !Array.isArray(value.resources) || value.resources.length > 64) {
    throw new Error("Website resource distribution draft has an unsupported envelope.");
  }
  const ids = new Set<string>();
  const resources = value.resources.map((raw): DistributionDraftEntry => {
    const fields = "assetPath,category,compatibleDeviceIds,compatibleFirmware,id,instructions,license,sha256,size,title,version";
    if (!record(raw) || Object.keys(raw).sort().join(",") !== fields || !text(raw.id, 96) || !/^[a-z0-9][a-z0-9._-]*$/.test(raw.id) || ids.has(raw.id) ||
        !text(raw.title, 160) || !["language", "hyphenation", "offline-bundle"].includes(String(raw.category)) || !text(raw.version, 64) ||
        !exactSet(raw.compatibleDeviceIds, candidateDevices) || !exactSet(raw.compatibleFirmware, candidateFirmware) ||
        !Number.isSafeInteger(raw.size) || Number(raw.size) < 1 || !hash(raw.sha256) || !text(raw.assetPath, 512) ||
        !text(raw.license, 256) || !Array.isArray(raw.instructions) || raw.instructions.length < 1 || raw.instructions.length > 8 ||
        raw.instructions.some((line) => !text(line, 500) || encoder.encode(line).length > 1000)) {
      throw new Error("Resource candidate has invalid identity, compatibility, size, checksum, provenance, or instructions.");
    }
    const category = raw.category as DistributionCategory;
    const categoryLimit = category === "language" ? 64 * 1024 : category === "hyphenation" ? 262144 : 64 * 1024 * 1024;
    if (Number(raw.size) > categoryLimit) throw new Error("Resource candidate exceeds its category size limit.");
    const path = raw.assetPath as string;
    const id = raw.id as string;
    const version = raw.version as string;
    if (path.startsWith("/") || path.includes("\\") || path.split("/").length !== 4 || path.split("/").some((part) => !part || part === "." || part === "..") ||
        !path.startsWith(`${category}/${id}/${version}/`) || !path.includes(`${raw.sha256}`) || !/^[\x21-\x7e]+$/.test(path)) {
      throw new Error("Resource candidate path is not immutable, content-addressed, and category-scoped.");
    }
    if ((category === "language" && !path.endsWith(".yaml")) || (category === "hyphenation" && !path.endsWith(".cphyph")) ||
        (category === "offline-bundle" && (!path.endsWith(".zip") || !(raw.instructions as string[]).some((line) => /intentionally incomplete/i.test(line))))) {
      throw new Error("Resource candidate format or offline-bundle completeness label is not compatible with its category.");
    }
    ids.add(id);
    return { id, title: raw.title as string, category, version, compatibleDeviceIds: [...raw.compatibleDeviceIds as string[]], compatibleFirmware: [...raw.compatibleFirmware as string[]], size: Number(raw.size), sha256: raw.sha256 as string, assetPath: path, license: raw.license as string, instructions: [...raw.instructions as string[]], ...(category === "offline-bundle" ? { complete: false as const } : {}) };
  });
  return { schemaVersion: 1, catalogVersion: value.catalogVersion, publishedAt: value.publishedAt, resources };
}
