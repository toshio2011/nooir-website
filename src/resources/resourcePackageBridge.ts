import type { DeviceId } from "../deviceCatalog";
import { folioProfileForWebsiteDevice, type WebsiteCatalogEntry } from "./catalogFeed";

/** Field-for-field metadata boundary proposed by Folio Nooir ResourcePackageBridge.
 * This only validates an entry that has already passed an approved signature check;
 * it never authenticates a catalog or authorizes a download/install.
 */
export type ResourcePackageEntry = {
  category: "language" | "hyphenation" | "bitmap-font" | "native-font" | "dictionary";
  id: string;
  version: string;
  assetPath: string;
  sha256: string;
  format: string;
  bytes: number;
  pointSize?: number;
  minPointSize?: number;
  maxPointSize?: number;
  styleMask?: number;
  compatibleDeviceIds: string[];
  compatibleFirmware: string[];
};

export type ResourceBridgeTarget = { deviceId: DeviceId; firmware: string };

const caps: Record<ResourcePackageEntry["category"], { bytes: number; format: string[]; suffix: string }> = {
  language: { bytes: 64 * 1024, format: ["yaml-v1"], suffix: ".yaml" },
  hyphenation: { bytes: 256 * 1024, format: ["cphyph-v1"], suffix: ".cphyph" },
  "bitmap-font": { bytes: 4 * 1024 * 1024, format: ["cpfont-v4"], suffix: ".cpfont" },
  "native-font": { bytes: 8 * 1024 * 1024, format: ["ttf", "otf"], suffix: "" },
  dictionary: { bytes: 128 * 1024 * 1024, format: ["stardict-zip-v1"], suffix: ".zip" },
};
const slug = /^[a-z0-9-]+$/;
// C3 bitmap family IDs are existing persisted catalog identifiers (for
// example, LexendDeca). Preserve their spelling while requiring a safe
// family token; other resource IDs remain lowercase Website slugs.
const bitmapFamilyId = /^[A-Za-z][A-Za-z0-9_-]*$/;
const version = /^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+|\+[A-Za-z0-9.-]+)?$/;
const hex = /^[\da-f]{64}$/i;

function fail(message: string): never { throw new Error(`Resource entry ${message}.`); }
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }

/** Mirror the bounded firmware bridge's metadata acceptance before presenting a signed entry. */
export function validateResourcePackageEntry(raw: unknown, target: ResourceBridgeTarget): { entry: ResourcePackageEntry; display: WebsiteCatalogEntry } {
  if (!isRecord(raw)) fail("must be an object");
  const category = raw.category;
  if (typeof category !== "string" || !Object.hasOwn(caps, category)) fail("has an unsupported category");
  const cap = caps[category as ResourcePackageEntry["category"]];
  const { id, version: packageVersion, assetPath, sha256, format, bytes } = raw;
  if (typeof id !== "string" || id.length > 80 ||
      !(category === "bitmap-font" ? bitmapFamilyId.test(id) : slug.test(id))) fail("has an invalid ID");
  if (typeof packageVersion !== "string" || packageVersion.length > 40 || !version.test(packageVersion)) fail("has an invalid version");
  if (typeof assetPath !== "string" || assetPath.length > 240 || !/^[A-Za-z0-9._/-]+$/.test(assetPath)) fail("has an invalid immutable path");
  const segments = assetPath.split("/");
  if (segments.length !== 4 || segments[0] !== category || segments[1] !== id || segments[2] !== packageVersion ||
      !segments[3] || segments[3] === "." || segments[3] === ".." || segments[3].startsWith(".") || segments[3].endsWith(".")) fail("path does not bind category, ID and version");
  if (typeof format !== "string" || format.length > 23 || !/^[a-z0-9.-]+$/.test(format) || !cap.format.includes(format)) fail("has an unsupported format");
  if (!Number.isSafeInteger(bytes) || Number(bytes) < 1 || Number(bytes) > cap.bytes) fail("has an invalid size");
  if (typeof sha256 !== "string" || !hex.test(sha256)) fail("has an invalid SHA-256");
  if (!Array.isArray(raw.compatibleDeviceIds) || !raw.compatibleDeviceIds.every((v) => typeof v === "string" && slug.test(v)) ||
      !Array.isArray(raw.compatibleFirmware) || !raw.compatibleFirmware.every((v) => typeof v === "string" && v.length <= 80 && /^[A-Za-z0-9.+-]+$/.test(v))) fail("has invalid compatibility metadata");

  const pointSize = raw.pointSize ?? 0;
  const minPointSize = raw.minPointSize ?? 0;
  const maxPointSize = raw.maxPointSize ?? 0;
  const styleMask = raw.styleMask ?? 0;
  const font = category === "bitmap-font" || category === "native-font";
  if (![pointSize, minPointSize, maxPointSize, styleMask].every(Number.isInteger) || Number(styleMask) < 0 || (Number(styleMask) & ~0x0f) !== 0) fail("has invalid font metrics");
  if (category === "bitmap-font" && (!styleMask || Number(pointSize) < 8 || Number(pointSize) > 22 || minPointSize || maxPointSize)) fail("has invalid bitmap-font metrics");
  if (category === "native-font" && (!styleMask || pointSize || Number(minPointSize) < 8 || Number(maxPointSize) > 22 || Number(minPointSize) > Number(maxPointSize))) fail("has invalid native-font metrics");
  if (!font && (pointSize || minPointSize || maxPointSize || styleMask)) fail("declares font metrics for a non-font package");
  if (cap.suffix && !assetPath.endsWith(cap.suffix)) fail("path extension does not match its format");
  if (category === "native-font" && !assetPath.endsWith(`.${format}`)) fail("path extension does not match its format");

  const deviceId = folioProfileForWebsiteDevice(target.deviceId);
  if (!(raw.compatibleDeviceIds as string[]).includes(deviceId) || !(raw.compatibleFirmware as string[]).includes(target.firmware)) fail("is incompatible with this device/firmware");
  const entry: ResourcePackageEntry = {
    category: category as ResourcePackageEntry["category"], id, version: packageVersion, assetPath,
    sha256: sha256.toLowerCase(), format, bytes: Number(bytes),
    ...(pointSize ? { pointSize: Number(pointSize) } : {}),
    ...(minPointSize ? { minPointSize: Number(minPointSize) } : {}),
    ...(maxPointSize ? { maxPointSize: Number(maxPointSize) } : {}),
    ...(styleMask ? { styleMask: Number(styleMask) } : {}),
    compatibleDeviceIds: [...raw.compatibleDeviceIds as string[]], compatibleFirmware: [...raw.compatibleFirmware as string[]],
  };
  const kind = category === "language" ? "translation" : category;
  const display: WebsiteCatalogEntry = {
    kind, path: assetPath, bytes: Number(bytes), sha256: sha256.toLowerCase(), format,
    profiles: [...raw.compatibleDeviceIds as string[]], compatibility: "validated",
    ...(category.includes("font") ? { family: id } : {}),
    ...(pointSize ? { pointSize: Number(pointSize) } : {}),
    ...(styleMask ? { style: String(styleMask), styles: ["regular", "bold", "italic", "bold-italic"].filter((_, index) => Boolean(Number(styleMask) & (1 << index))) } : {}),
  };
  return { entry, display };
}
