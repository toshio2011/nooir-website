import { XMLParser } from "fast-xml-parser";

type XmlObject = Record<string, unknown>;
type ZipFiles = Record<string, Uint8Array>;
const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  trimValues: false,
  processEntities: true,
});
const imageExtensions = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp"]);

function asObject(value: unknown): XmlObject | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as XmlObject : undefined;
}
function asList(value: unknown): unknown[] { return value === undefined ? [] : Array.isArray(value) ? value : [value]; }
function decodeXml(bytes: Uint8Array, label: string): string {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)) throw new Error(`${label} uses unsupported XML declarations.`);
  try { return text; } catch { throw new Error(`${label} could not be read.`); }
}
function parseXml(bytes: Uint8Array, label: string): XmlObject {
  let value: unknown;
  try { value = xml.parse(decodeXml(bytes, label)); }
  catch (error) {
    if (error instanceof Error && error.message.includes("unsupported XML declarations")) throw error;
    throw new Error(`${label} is malformed XML.`);
  }
  const result = asObject(value);
  if (!result) throw new Error(`${label} is malformed XML.`);
  return result;
}

/** Resolve an EPUB-internal resource like the Hub resolver: local package files only. */
export function resolveEpubPath(baseFile: string, reference: string): string | null {
  const href = reference.trim();
  if (!href || href.length > 2048 || href.includes("\\") || href.startsWith("/") ||
      /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return null;
  const withoutFragment = href.split("#", 1)[0]!;
  if (withoutFragment.includes("?")) return null;
  let decoded: string;
  try { decoded = decodeURIComponent(withoutFragment); } catch { return null; }
  const parts = baseFile.split("/").slice(0, -1);
  for (const part of decoded.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(part);
  }
  return parts.length ? parts.join("/") : null;
}

function imageCandidates(attributes: XmlObject): string[] {
  const fromSrcset = (key: string) => asList(attributes[`@_${key}`]).flatMap(() => {
    const raw = String(attributes[`@_${key}`] ?? "");
    return raw.split(",").slice(0, 16).map((item) => {
      const [path, descriptor = ""] = item.trim().split(/\s+/, 2);
      const desc = descriptor.toLowerCase();
      const weight = desc.endsWith("w") ? Number.parseFloat(desc.slice(0, -1)) || 0
        : desc.endsWith("x") ? (Number.parseFloat(desc.slice(0, -1)) || 0) * 1000 : 0;
      return path ? { path, weight } : null;
    }).filter((item): item is { path: string; weight: number } => item !== null);
  });
  const responsive = [...fromSrcset("srcset"), ...fromSrcset("data-srcset")]
    .sort((a, b) => b.weight - a.weight).map((item) => item.path);
  const local = ["data-src", "data-original", "data-lazy-src", "src", "href", "xlink:href"]
    .map((key) => String(attributes[`@_${key}`] ?? "").trim()).filter(Boolean);
  return [...new Set([...responsive, ...local])].slice(0, 16);
}

function collectChapterImages(root: XmlObject, chapterPath: string, files: ZipFiles): Array<[string, Uint8Array]> {
  const images: Array<[string, Uint8Array]> = [];
  let visibleText = false;
  const walk = (value: unknown, key = "", inBody = false): void => {
    if (Array.isArray(value)) { for (const child of value) walk(child, key, inBody); return; }
    const node = asObject(value);
    if (!node) {
      if (inBody && typeof value === "string" && value.trim()) visibleText = true;
      return;
    }
    const tag = key.toLowerCase();
    if (["head", "nav", "script", "style", "noscript", "title"].includes(tag)) return;
    if (tag === "img" || tag === "image") {
      const candidates = imageCandidates(node);
      let selected: [string, Uint8Array] | undefined;
      for (const candidate of candidates) {
        const path = resolveEpubPath(chapterPath, candidate);
        const extension = path?.split(".").pop()?.toLowerCase();
        if (!path || !extension || !imageExtensions.has(extension)) continue;
        const bytes = files[path];
        if (bytes?.length) { selected = [path, bytes]; break; }
      }
      if (!selected) throw new Error("An EPUB illustration has no usable local raster image.");
      images.push(selected);
      if (images.length > 300) throw new Error("EPUB contains more than 300 pages; split it into smaller books.");
      return;
    }
    const body = inBody || tag === "body";
    for (const [childKey, child] of Object.entries(node)) {
      if (!childKey.startsWith("@_")) walk(child, childKey, body);
    }
  };
  walk(root);
  if (visibleText) throw new Error("This EPUB contains visible text. Text-based EPUB import is still being ported; no text was discarded.");
  return images;
}

export type EpubImagePage = { path: string; bytes: Uint8Array; chapter: string; cover?: boolean };
export type EpubPackageMetadata = { title?: string; author?: string; description?: string; language?: string; publisher?: string; rights?: string; genres?: string[]; rightToLeft?: boolean };
export type ImageEpubPackage = { pages: EpubImagePage[]; metadata: EpubPackageMetadata };

/** Read only image-led EPUB pages in OPF spine order; never fetch remote assets. */
export function readImagePackageFromEpub(files: ZipFiles): ImageEpubPackage {
  const mime = files.mimetype;
  if (!mime || new TextDecoder().decode(mime) !== "application/epub+zip") throw new Error("The ZIP is not a valid EPUB package.");
  const containerBytes = files["META-INF/container.xml"];
  if (!containerBytes) throw new Error("EPUB package is missing META-INF/container.xml.");
  if (files["META-INF/encryption.xml"]) throw new Error("Encrypted EPUB resources are not supported; no DRM bypass is attempted.");
  const container = parseXml(containerBytes, "EPUB container");
  const rootfile = asObject(asObject(asObject(container.container)?.rootfiles)?.rootfile);
  const opfPath = String(rootfile?.["@_full-path"] ?? "");
  if (!opfPath || opfPath.startsWith("/") || opfPath.split("/").some((part) => part === "..") || !files[opfPath]) {
    throw new Error("EPUB package points to an unsafe or missing content document.");
  }
  const opf = parseXml(files[opfPath]!, "EPUB content document");
  const pkg = asObject(opf.package);
  const manifest = asObject(pkg?.manifest), spine = asObject(pkg?.spine);
  if (!manifest || !spine) throw new Error("EPUB content document has no manifest or reading order.");
  const meta = asObject(pkg?.metadata);
  const metadataField = (name: string, limit: number): string | undefined => {
    const raw = asList(meta?.[name])[0];
    const object = asObject(raw);
    const value = typeof raw === "string" ? raw : String(object?.["#text"] ?? "");
    const normalized = value.trim().slice(0, limit);
    return normalized || undefined;
  };
  const metadata: EpubPackageMetadata = {
    title: metadataField("title", 150), author: metadataField("creator", 90),
    description: metadataField("description", 2000), language: metadataField("language", 35),
    publisher: metadataField("publisher", 160), rights: metadataField("rights", 512),
    genres: asList(meta?.subject).map((raw) => {
      const item = asObject(raw);
      const value = typeof raw === "string" ? raw : String(item?.["#text"] ?? "");
      return value.trim().slice(0, 160);
    }).filter(Boolean).slice(0, 64),
  };
  const declaredDirection = String(spine["@_page-progression-direction"] ?? "").trim().toLowerCase();
  const languageCode = (metadata.language ?? "").trim().toLowerCase().split(/[-_]/, 1)[0];
  const rtlLanguages = new Set(["ar", "fa", "he", "ur", "ps", "sd", "ug", "yi"]);
  metadata.rightToLeft = declaredDirection === "rtl" ? true : declaredDirection === "ltr" ? false : rtlLanguages.has(languageCode ?? "");
  const byId = new Map<string, { path: string; mediaType: string; properties: string }>();
  let officialCoverPath: string | undefined;
  for (const raw of asList(manifest.item)) {
    const item = asObject(raw);
    if (!item) continue;
    const id = String(item["@_id"] ?? "");
    const path = resolveEpubPath(opfPath, String(item["@_href"] ?? ""));
    if (!id || !path) continue;
    const mediaType = String(item["@_media-type"] ?? "");
    const properties = String(item["@_properties"] ?? "");
    byId.set(id, { path, mediaType, properties });
    if (properties.split(/\s+/).includes("cover-image") && mediaType.toLowerCase().startsWith("image/")) officialCoverPath = path;
  }
  if (!officialCoverPath) {
    const legacyCoverId = asList(meta?.meta).map(asObject)
      .find((item) => item?.["@_name"] === "cover")?.["@_content"];
    const legacyCover = byId.get(String(legacyCoverId ?? ""));
    if (legacyCover?.mediaType.toLowerCase().startsWith("image/")) officialCoverPath = legacyCover.path;
  }
  const pages: EpubImagePage[] = [];
  if (officialCoverPath) {
    const cover = files[officialCoverPath];
    if (!cover) throw new Error("EPUB cover points to a missing image.");
    const extension = officialCoverPath.split(".").pop()?.toLowerCase() ?? "";
    if (!imageExtensions.has(extension)) throw new Error("EPUB cover image format is unsupported.");
    pages.push({ path: officialCoverPath, bytes: cover, chapter: "Section 1", cover: true });
  }
  const spineItems = asList(spine.itemref);
  if (!spineItems.length || spineItems.length > 1200) throw new Error("EPUB reading order is empty or exceeds 1,200 sections.");
  let sectionNumber = 0;
  for (const raw of spineItems) {
    const ref = asObject(raw);
    if (String(ref?.["@_linear"] ?? "yes").toLowerCase() === "no") continue;
    const item = byId.get(String(ref?.["@_idref"] ?? ""));
    if (!item || item.properties.split(/\s+/).includes("nav")) continue;
    if (item.mediaType !== "application/xhtml+xml") throw new Error("EPUB spine contains an unsupported document type.");
    const bytes = files[item.path];
    if (!bytes) throw new Error("EPUB reading order points to a missing section.");
    const chapter = parseXml(bytes, "EPUB section");
    const section = `Section ${++sectionNumber}`;
    pages.push(...collectChapterImages(chapter, item.path, files).map(([path, bytes]) => ({ path, bytes, chapter: section })));
    if (pages.length > 300) throw new Error("EPUB contains more than 300 pages; split it into smaller books.");
  }
  if (pages.length > 300) throw new Error("EPUB contains more than 300 pages; split it into smaller books.");
  if (!pages.length) throw new Error("No local page images were found in the EPUB reading order.");
  return { pages, metadata };
}

export function readImagePageEntriesFromEpub(files: ZipFiles): EpubImagePage[] {
  return readImagePackageFromEpub(files).pages;
}

/** Compatibility view of linear spine images, excluding the separate OPF cover entry. */
export function readImagePagesFromEpub(files: ZipFiles): Array<[string, Uint8Array]> {
  return readImagePackageFromEpub(files).pages.filter(({ cover }) => !cover).map(({ path, bytes }) => [path, bytes]);
}
