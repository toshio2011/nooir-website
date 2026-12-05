import { writeHubZip, type HubZipMember } from "./hubZipWriter";

export type HubCompatibleCbzPage = {
  chapter: string;
  bytes: Uint8Array;
  width: number;
  height: number;
  imageType: "PNG" | "JPEG";
  isCover?: boolean;
};

export type HubArchiveMetadata = {
  title: string;
  author?: string;
  artist?: string;
  description?: string;
  genres?: readonly string[];
  publisher?: string;
  language?: string;
  series?: string;
  identifier?: string;
  sourceUrl?: string;
  status?: string;
  rights?: string;
  direction?: "LEFT_TO_RIGHT" | "RIGHT_TO_LEFT" | "TOP_TO_BOTTOM";
};

function xml(value: string): string {
  let result = "";
  for (const character of value) {
    switch (character) {
      case "&": result += "&amp;"; break;
      case "<": result += "&lt;"; break;
      case ">": result += "&gt;"; break;
      case "\"": result += "&quot;"; break;
      case "'": result += "&apos;"; break;
      default: {
        const code = character.charCodeAt(0);
        if (code >= 32 || character === "\n" || character === "\t") result += character;
      }
    }
  }
  return result;
}

function jsonString(value: string): string {
  let result = '"';
  for (const character of value) {
    const code = character.charCodeAt(0);
    switch (character) {
      case "\\": result += "\\\\"; break;
      case "\"": result += "\\\""; break;
      case "\n": result += "\\n"; break;
      case "\r": result += "\\r"; break;
      case "\t": result += "\\t"; break;
      default: result += code < 32 ? `\\u${code.toString(16).padStart(4, "0")}` : character;
    }
  }
  return result + '"';
}

/** CBZ container port of MihonNooir BookArchiveWriter at b5edb302. */
export function writeHubCompatibleCbz(pages: readonly HubCompatibleCbzPage[], metadata: HubArchiveMetadata): Uint8Array {
  if (pages.length === 0) throw new Error("At least one manga page is required");
  if (pages.length >= 65535) throw new Error("Too many pages");

  const files: HubZipMember[] = [];
  const sections = new Map<string, number[]>();
  let dedicatedCover = false;
  pages.forEach((page, index) => {
    if (!Number.isInteger(page.width) || !Number.isInteger(page.height) || page.width <= 0 || page.height <= 0 || page.bytes.length === 0) {
      throw new Error("Invalid image page");
    }
    if (page.imageType === "JPEG" && !(page.bytes.length >= 4 && page.bytes[0] === 0xff && page.bytes[1] === 0xd8 && page.bytes[2] === 0xff)) {
      throw new Error("Invalid JPEG page signature");
    }
    const pageNumber = index + 1;
    const extension = page.imageType === "JPEG" ? "jpg" : "png";
    files.push({ name: `pages/p${String(pageNumber).padStart(5, "0")}.${extension}`, bytes: page.bytes });
    if (pageNumber === 1 && page.isCover) dedicatedCover = true;
    const sectionPages = sections.get(page.chapter) ?? [];
    sectionPages.push(pageNumber);
    sections.set(page.chapter, sectionPages);
  });

  const bookmarks = new Map<number, string>();
  for (const [chapter, sectionPages] of sections) bookmarks.set(sectionPages[0]! - 1, chapter);
  const pageInfo = pages.map((_page, index) => {
    const attributes = [`Image="${index}"`];
    if (index === 0 && dedicatedCover) attributes.push('Type="FrontCover"');
    const bookmark = bookmarks.get(index);
    if (bookmark !== undefined) attributes.push(`Bookmark="${xml(bookmark)}"`);
    return `<Page ${attributes.join(" ")}/>`;
  }).join("");
  files.push({
    name: "ComicInfo.xml",
    bytes: new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n<ComicInfo xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><Title>${xml(metadata.title)}</Title><Series>${xml(metadata.series ?? metadata.title)}</Series><Writer>${xml(metadata.author ?? "")}</Writer><Penciller>${xml(metadata.artist ?? "")}</Penciller><Publisher>${xml(metadata.publisher ?? "")}</Publisher><Summary>${xml(metadata.description ?? "")}</Summary><Genre>${xml((metadata.genres ?? []).join(", "))}</Genre><LanguageISO>${xml(metadata.language ?? "en")}</LanguageISO><Web>${xml(metadata.sourceUrl ?? "")}</Web><Manga>YesAndRightToLeft</Manga><PageCount>${pages.length}</PageCount><Pages>${pageInfo}</Pages></ComicInfo>`),
  });

  const value = (key: keyof HubArchiveMetadata, fallback = "") => metadata[key] as string | undefined ?? fallback;
  const genres = metadata.genres ?? [];
  files.push({
    name: "nooir-metadata.json",
    bytes: new TextEncoder().encode(
      `{"title":${jsonString(value("title"))},"author":${jsonString(value("author"))},"artist":${jsonString(value("artist"))},"description":${jsonString(value("description"))},"genres":[${genres.map(jsonString).join(",")}],"publisher":${jsonString(value("publisher"))},"language":${jsonString(value("language", "en"))},"series":${jsonString(value("series", value("title")))},"identifier":${jsonString(value("identifier"))},"sourceUrl":${jsonString(value("sourceUrl"))},"status":${jsonString(value("status"))},"rights":${jsonString(value("rights"))}}`,
    ),
  });

  return writeHubZip(files, 6, new Date(2020, 0, 1));
}
