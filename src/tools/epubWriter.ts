import { writeHubZip, type HubZipMember } from "./hubZipWriter";
import { createHubNameUuid } from "./hubUuid";
import type { HubArchiveMetadata, HubCompatibleCbzPage } from "./cbzWriter";

export type HubEpubVersion = "EPUB2" | "EPUB3";

const enc = new TextEncoder();
const MAX_EPUB2_OPF_BYTES = 512 * 1024;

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

function metadataJson(metadata: HubArchiveMetadata): string {
  const value = (key: keyof HubArchiveMetadata, fallback = "") => metadata[key] as string | undefined ?? fallback;
  const genres = metadata.genres ?? [];
  return `{"title":${jsonString(value("title"))},"author":${jsonString(value("author"))},"artist":${jsonString(value("artist"))},"description":${jsonString(value("description"))},"genres":[${genres.map(jsonString).join(",")}],"publisher":${jsonString(value("publisher"))},"language":${jsonString(value("language", "en"))},"series":${jsonString(value("series", value("title")))},"identifier":${jsonString(value("identifier"))},"sourceUrl":${jsonString(value("sourceUrl"))},"status":${jsonString(value("status"))},"rights":${jsonString(value("rights"))}}`;
}

function archiveFiles(pages: readonly HubCompatibleCbzPage[], metadata: HubArchiveMetadata, version: HubEpubVersion, pagesPerXhtml: number): Record<string, Uint8Array> {
  if (pages.length === 0) throw new Error("At least one manga page is required");
  if (!Number.isInteger(pagesPerXhtml) || pagesPerXhtml < 0 || pagesPerXhtml > 999) throw new Error("EPUB pages per XHTML must be between 0 and 999");
  if (pages.length >= 65535) throw new Error("EPUB page count exceeds 65535; export smaller volumes");
  const files: Record<string, Uint8Array> = {};
  files.mimetype = enc.encode("application/epub+zip");
  files["META-INF/container.xml"] = enc.encode(version === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);

  const chapters: Array<{ title: string; firstPage: number }> = [];
  const sections = new Map<string, number[]>();
  const pageTypes: HubCompatibleCbzPage["imageType"][] = [];
  const groups: Array<{ start: number; pages: number[]; chapter: string }> = [];
  let currentGroup: number[] = [];
  let currentChapter = "";
  let previousChapter: string | undefined;
  let hasRealCover = false;
  const count = pages.length;

  const writeGroupXhtml = (start: number, groupPages: readonly number[], chapter: string) => {
    const images = groupPages.map((number) => {
      const extension = pageTypes[number - 1] === "JPEG" ? "jpg" : "png";
      return `<div class="page"><img src="../images/p${String(number).padStart(5, "0")}.${extension}" alt="Page ${number}"/></div>`;
    }).join("");
    files[`OEBPS/text/p${String(start).padStart(5, "0")}.xhtml`] = enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${xml(metadata.language ?? "en")}"><head><title>${xml(chapter)}</title><style type="text/css">html,body{margin:0;padding:0;background:#fff;text-align:center}.page{page-break-after:always}.page:last-child{page-break-after:auto}.page img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;margin:auto}</style></head><body>${images}</body></html>`,
    );
  };

  const flushGroup = () => {
    if (currentGroup.length === 0) return;
    const start = currentGroup[0]!;
    if (version === "EPUB3") {
      const content = currentGroup.map((number) => {
        const extension = pageTypes[number - 1] === "JPEG" ? "jpg" : "png";
        return `<div class="page"><img alt="Page ${number}" src="../images/p${String(number).padStart(5, "0")}.${extension}"/></div>`;
      }).join("");
      files[`OEBPS/text/p${String(start).padStart(5, "0")}.xhtml`] = enc.encode(
        `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" lang="${xml(metadata.language ?? "en")}"><head><title>${xml(metadata.title)}</title><style>html,body{margin:0;padding:0;background:white}.page{page-break-after:always;break-after:page;text-align:center}.page:last-child{page-break-after:auto;break-after:auto}.page img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;margin:auto}</style></head><body>${content}</body></html>`,
      );
    } else writeGroupXhtml(start, currentGroup, currentChapter);
    groups.push({ start, pages: [...currentGroup], chapter: currentChapter });
    currentGroup = [];
  };

  pages.forEach((page, index) => {
    if (!Number.isInteger(page.width) || !Number.isInteger(page.height) || page.width <= 0 || page.height <= 0 || page.bytes.length === 0) {
      throw new Error("Invalid image page");
    }
    if (page.imageType === "JPEG" && !(page.bytes.length >= 4 && page.bytes[0] === 0xff && page.bytes[1] === 0xd8 && page.bytes[2] === 0xff)) {
      throw new Error("Invalid JPEG page signature");
    }
    const pageNumber = index + 1;
    if (pagesPerXhtml !== 1 && currentGroup.length > 0 &&
        (currentChapter !== page.chapter || (pagesPerXhtml !== 0 && currentGroup.length >= pagesPerXhtml))) flushGroup();
    const extension = page.imageType === "JPEG" ? "jpg" : "png";
    files[`OEBPS/images/p${String(pageNumber).padStart(5, "0")}.${extension}`] = page.bytes;
    pageTypes.push(page.imageType);
    hasRealCover ||= pageNumber === 1 && page.isCover === true;
    const section = sections.get(page.chapter) ?? [];
    section.push(pageNumber);
    sections.set(page.chapter, section);
    if (page.chapter !== previousChapter) chapters.push({ title: page.chapter, firstPage: pageNumber });
    previousChapter = page.chapter;

    if (pagesPerXhtml === 1) {
      groups.push({ start: pageNumber, pages: [pageNumber], chapter: page.chapter });
      const indexText = String(pageNumber).padStart(5, "0");
      if (version === "EPUB3") {
        files[`OEBPS/text/p${indexText}.xhtml`] = enc.encode(
          `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" lang="${xml(metadata.language ?? "en")}"><head><title>${xml(metadata.title)}</title><meta name="viewport" content="width=${page.width},height=${page.height}"/><style>html,body{margin:0;padding:0;width:100%;height:100%;background:white}img{display:block;width:100%;height:100%;object-fit:contain}</style></head><body><img alt="Page ${pageNumber}" src="../images/p${indexText}.${extension}"/></body></html>`,
        );
      } else {
        files[`OEBPS/text/p${indexText}.xhtml`] = enc.encode(
          `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${xml(metadata.language ?? "en")}"><head>\n<title>${xml(page.chapter)} — ${pageNumber}</title>\n<style type="text/css">html,body{margin:0;padding:0;background:#fff;text-align:center}\nimg{display:block;max-width:100%;max-height:100%;width:auto;height:auto;margin:auto}</style>\n</head><body><div><img src="../images/p${indexText}.${extension}" alt="Page ${pageNumber}"/></div></body></html>`,
        );
      }
    } else {
      if (currentGroup.length === 0) currentChapter = page.chapter;
      currentGroup.push(pageNumber);
    }
  });
  if (pagesPerXhtml !== 1) flushGroup();

  const imageItems = pages.map((page, index) => {
    const pageNumber = index + 1;
    const extension = page.imageType === "JPEG" ? "jpg" : "png";
    const id = version === "EPUB3" ? `i${pageNumber}` : pageNumber === 1 ? "cover-image" : `i${pageNumber}`;
    const mediaType = page.imageType === "JPEG" ? "image/jpeg" : "image/png";
    return `<item id="${id}" href="images/p${String(pageNumber).padStart(5, "0")}.${extension}" media-type="${mediaType}"${version === "EPUB3" && pageNumber === 1 ? ' properties="cover-image"' : ""}/>`;
  }).join("");
  const pageItems = groups.map(({ start }) => `<item id="p${start}" href="text/p${String(start).padStart(5, "0")}.xhtml" media-type="application/xhtml+xml"/>`).join("");

  if (version === "EPUB3") {
    const title = metadata.title.trim() ? metadata.title : "Untitled";
    const language = metadata.language?.trim() ? metadata.language : "und";
    const identifier = metadata.identifier?.trim() ? metadata.identifier : `urn:uuid:${crypto.randomUUID()}`;
    const creator = metadata.author?.trim() ? `<dc:creator>${xml(metadata.author)}</dc:creator>` : "";
    const publisher = metadata.publisher?.trim() ? `<dc:publisher>${xml(metadata.publisher)}</dc:publisher>` : "";
    const description = metadata.description?.trim() ? `<dc:description>${xml(metadata.description)}</dc:description>` : "";
    const rights = metadata.rights?.trim() ? `<dc:rights>${xml(metadata.rights)}</dc:rights>` : "";
    const subjects = (metadata.genres ?? []).filter((value) => value.trim()).map((value) => `<dc:subject>${xml(value)}</dc:subject>`).join("");
    const direction = (metadata.direction ?? "RIGHT_TO_LEFT") === "RIGHT_TO_LEFT" ? "rtl" : "ltr";
    const nav = Array.from(sections.entries()).map(([chapter, chapterPages]) => {
      const firstPage = chapterPages[0]!;
      const start = groups.filter(({ start: groupStart }) => groupStart <= firstPage).at(-1)?.start ?? firstPage;
      return `<li><a href="text/p${String(start).padStart(5, "0")}.xhtml">${xml(chapter)}</a></li>`;
    }).join("");
    files["OEBPS/package.opf"] = enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" prefix="rendition: http://www.idpf.org/vocab/rendition/#"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(title)}</dc:title>${creator}${publisher}<dc:language>${xml(language)}</dc:language>${description}${rights}${subjects}<meta name="cover" content="i1"/><meta property="dcterms:modified">1970-01-01T00:00:00Z</meta><meta property="rendition:layout">pre-paginated</meta><meta property="rendition:orientation">auto</meta><meta property="rendition:spread">none</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${imageItems}${pageItems}</manifest><spine page-progression-direction="${direction}">${groups.map(({ start }) => `<itemref idref="p${start}"/>`).join("")}</spine></package>`,
    );
    files["OEBPS/nav.xhtml"] = enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${xml(metadata.language ?? "en")}"><head><title>Contents</title></head><body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${nav}</ol></nav></body></html>`,
    );
    files["META-INF/nooir-metadata.json"] = enc.encode(metadataJson(metadata));
  } else {
    const lang = metadata.language?.trim() ? metadata.language : "und";
    const identifier = metadata.identifier?.trim() ? metadata.identifier : `urn:uuid:${createHubNameUuid(`manganooir:${metadata.series ?? metadata.title}:${metadata.title}:${metadata.author ?? ""}`)}`;
    const creator = metadata.author?.trim() ? xml(metadata.author) : metadata.artist?.trim() ? xml(metadata.artist) : "";
    const subjects = (metadata.genres ?? []).filter((value) => value.trim()).map((value) => `<dc:subject>${xml(value)}</dc:subject>`).join("");
    const dc = `<dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(metadata.title)}</dc:title>${creator ? `<dc:creator>${creator}</dc:creator>` : ""}<dc:language>${xml(lang)}</dc:language>${metadata.description?.trim() ? `<dc:description>${xml(metadata.description)}</dc:description>` : ""}${metadata.publisher?.trim() ? `<dc:publisher>${xml(metadata.publisher)}</dc:publisher>` : ""}${subjects}<meta name="cover" content="cover-image"/>`;
    const guide = hasRealCover
      ? "<guide><reference type=\"cover\" title=\"Cover\" href=\"text/p00001.xhtml\"/><reference type=\"start\" title=\"Start\" href=\"text/p00001.xhtml\"/></guide>"
      : "";
    const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid">\n<metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">${dc}</metadata>\n<manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>${imageItems}${pageItems}</manifest><spine toc="ncx">${groups.map(({ start }) => `<itemref idref="p${start}"/>`).join("")}</spine>${guide}</package>`;
    if (enc.encode(opf).byteLength > MAX_EPUB2_OPF_BYTES) throw new Error("EPUB 2 OPF exceeds 512 KiB; export smaller chapter ranges");
    files["OEBPS/package.opf"] = enc.encode(opf);
    const navPoints = chapters.map(({ title: chapter, firstPage }, index) => {
      const start = groups.filter(({ start: groupStart }) => groupStart <= firstPage).at(-1)?.start ?? firstPage;
      return `<navPoint id="n${index + 1}" playOrder="${index + 1}"><navLabel><text>${xml(chapter.trim() ? chapter : `Chapter ${index + 1}`)}</text></navLabel><content src="text/p${String(start).padStart(5, "0")}.xhtml"/></navPoint>`;
    }).join("");
    files["OEBPS/toc.ncx"] = enc.encode(
      `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">\n<head><meta name="dtb:uid" content="${xml(identifier)}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head>\n<docTitle><text>${xml(metadata.title)}</text></docTitle><navMap>${navPoints}</navMap></ncx>`,
    );
  }
  return files;
}

/** EPUB 2/3 image-book writers ported from MihonNooir BookArchiveWriter/Epub2Writer. */
export function writeHubCompatibleEpub(
  pages: readonly HubCompatibleCbzPage[],
  metadata: HubArchiveMetadata,
  version: HubEpubVersion,
  pagesPerXhtml = 1,
): Uint8Array {
  const files = archiveFiles(pages, metadata, version, pagesPerXhtml);
  const members: HubZipMember[] = Object.entries(files).map(([name, bytes]) => ({
    name,
    bytes,
    method: name === "mimetype" ? "STORE" : "DEFLATE",
  }));
  return writeHubZip(members, 6, new Date(2020, 0, 1));
}
