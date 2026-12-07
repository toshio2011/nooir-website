import { writeHubZip, type HubZipMember } from "./hubZipWriter";
import type { PdfTextLayoutPage } from "./pdfReflowProcessor";

const encoder = new TextEncoder();
const MAX_PAGES = 300;
const MAX_TEXT = 1_000_000;
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;

function xml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

/** Build an EPUB2/3 reflow book, preserving unsupported pages as bounded JPEGs. */
export function createPdfTextReflowEpub(
  pages: readonly PdfTextLayoutPage[],
  metadata: { title?: string; author?: string },
  format: "EPUB2" | "EPUB3",
): Uint8Array {
  if (!pages.length || pages.length > MAX_PAGES) throw new Error("PDF reflow accepts 1–300 pages.");
  const hasText = pages.some((page) => page.paragraphs.some((paragraph) => paragraph.text.length > 0));
  const hasFallback = pages.some((page) => page.fallbackImage !== undefined);
  if (!hasText && !hasFallback) throw new Error("PDF contains no extractable text. OCR is not available.");
  let textCharacters = 0, previousPage = 0;
  let imageBytes = 0, imageCount = 0;
  let coverImageId: string | undefined;
  type Section = { first: number; last: number; body: string };
  const sections: Section[] = [];
  const imageMembers: HubZipMember[] = [];
  const imageManifest: string[] = [];
  const pendingBody: string[] = [];
  let pendingFirst = 0, pendingLast = 0, pendingLength = 0;
  const finishSection = () => {
    if (!pendingBody.length) return;
    sections.push({ first: pendingFirst, last: pendingLast, body: pendingBody.join("\n") });
    pendingBody.length = 0;
    pendingLength = 0;
  };
  for (const page of pages) {
    if (!Number.isInteger(page.pageNumber) || page.pageNumber <= previousPage) throw new Error("PDF reflow pages must remain in source order.");
    previousPage = page.pageNumber;
    const pageTextLength = page.paragraphs.reduce((sum, paragraph) => sum + paragraph.text.length, 0);
    const needsImage = Boolean(page.fallbackReason || page.fallbackImage || pageTextLength < 45);
    if (needsImage) {
      const fallback = page.fallbackImage;
      if (!fallback) {
        const reason = page.fallbackReason === "text-extraction"
          ? "could not be extracted safely"
          : page.fallbackReason === "annotations"
            ? "contains visible annotations"
          : page.graphicsOperations.length || page.fallbackReason === "artwork"
            ? `contains artwork${page.graphicsOperations.length ? ` (${page.graphicsOperations.slice(0, 3).join(", ")})` : ""}`
            : "has too little extractable text for safe reflow";
        throw new Error(`PDF page ${page.pageNumber} ${reason}; render a safe page image to preserve it or choose image-based PDF conversion.`);
      }
      if (!Number.isInteger(fallback.width) || !Number.isInteger(fallback.height) || fallback.width < 1 || fallback.height < 1 || fallback.width * fallback.height > 3_520_000) {
        throw new Error(`PDF page ${page.pageNumber} fallback image dimensions are invalid or exceed 3.52 megapixels.`);
      }
      if (fallback.bytes.byteLength < 4 || fallback.bytes.byteLength > 12 * 1024 * 1024 || fallback.bytes[0] !== 0xff || fallback.bytes[1] !== 0xd8 || fallback.bytes.at(-2) !== 0xff || fallback.bytes.at(-1) !== 0xd9) {
        throw new Error(`PDF page ${page.pageNumber} fallback image is not a bounded JPEG.`);
      }
      imageBytes += fallback.bytes.byteLength;
      if (imageBytes > 32 * 1024 * 1024) throw new Error("PDF mixed-page images exceed the 32 MiB reflow-image limit.");
      finishSection();
      imageCount++;
      const id = `img${imageCount}`;
      const path = `images/img${String(imageCount).padStart(5, "0")}.jpg`;
      const cover = page.pageNumber === 1;
      if (cover) coverImageId = id;
      imageManifest.push(`<item id="${id}" href="${path}" media-type="image/jpeg"${cover && format === "EPUB3" ? ' properties="cover-image"' : ""}/>`);
      imageMembers.push({ name: `OEBPS/${path}`, bytes: fallback.bytes });
      const imageHtml = `<figure><img src="../${path}" alt="PDF page ${page.pageNumber} (image content)"/></figure>`;
      sections.push({ first: page.pageNumber, last: page.pageNumber, body: `<!-- source PDF page ${page.pageNumber} -->\n${imageHtml}` });
      continue;
    }
    textCharacters += Math.max(page.textCharacters, pageTextLength);
    if (textCharacters > MAX_TEXT) throw new Error("PDF text exceeds the 1,000,000 character reflow limit.");
    if (page.opensSection && pendingBody.length) finishSection();
    if (!pendingBody.length) pendingFirst = page.pageNumber;
    pendingLast = page.pageNumber;
    const blocks: Array<{ y: number; order: number; html: string }> = page.paragraphs.map(({ y, text }, order) => ({
      y, order, html: `<p>${xml(text)}</p>`,
    }));
    page.pictures.forEach((picture) => {
      if (!Number.isInteger(picture.width) || !Number.isInteger(picture.height) || picture.width < 1 || picture.height < 1 ||
          picture.width * picture.height > 3_520_000 || picture.bytes.byteLength < 4 || picture.bytes.byteLength > 6 * 1024 * 1024 ||
          picture.bytes[0] !== 0xff || picture.bytes[1] !== 0xd8 || picture.bytes.at(-2) !== 0xff || picture.bytes.at(-1) !== 0xd9) {
        throw new Error(`PDF page ${page.pageNumber} has an embedded image that exceeds safe EPUB bounds.`);
      }
      imageBytes += picture.bytes.byteLength;
      if (imageBytes > 32 * 1024 * 1024) throw new Error("PDF mixed-page images exceed the 32 MiB reflow-image limit.");
      imageCount++;
      const id = `img${imageCount}`;
      const path = `images/img${String(imageCount).padStart(5, "0")}.jpg`;
      imageManifest.push(`<item id="${id}" href="${path}" media-type="image/jpeg"/>`);
      imageMembers.push({ name: `OEBPS/${path}`, bytes: picture.bytes });
      blocks.push({ y: picture.top, order: page.paragraphs.length + imageCount,
        html: `<figure><img src="../${path}" alt="Illustration on PDF page ${page.pageNumber}"/></figure>` });
    });
    const pageBody = `<!-- source PDF page ${page.pageNumber} -->\n${blocks.sort((a, b) => a.y - b.y || a.order - b.order).map(({ html }) => html).join("\n")}`;
    pendingBody.push(pageBody);
    pendingLength += pageBody.length + (pendingBody.length > 1 ? 1 : 0);
    if (pendingLength > 300_000) finishSection();
  }
  finishSection();
  const title = (metadata.title?.trim() || "Imported PDF").slice(0, 512);
  const author = (metadata.author?.trim() || "").slice(0, 512);
  const language = "en";
  const identifier = `urn:uuid:${crypto.randomUUID()}`;
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const sectionEntries = sections.map((section, index) => {
    const sequence = String(index + 1).padStart(5, "0");
    const title = section.first === section.last ? `PDF page ${section.first}` : `PDF pages ${section.first}–${section.last}`;
    const path = `text/s${sequence}.xhtml`;
    const body = format === "EPUB2" ? section.body.replace(/<figure>/g, '<div class="illustration">').replace(/<\/figure>/g, "</div>") : section.body;
    const document = `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${language}">\n<head><title>${xml(title)}</title><meta name="viewport" content="width=device-width"/>\n<style type="text/css">body{margin:4%;line-height:1.45;font-family:serif}p{margin:.7em 0}h1,h2,h3{break-after:avoid}img{display:block;max-width:100%;height:auto;margin:1em auto}figure{margin:1em 0;text-align:center}figcaption{font-size:.85em}pre{white-space:pre-wrap;overflow-wrap:anywhere}blockquote{margin:1em 4%}table{border-collapse:collapse;max-width:100%;width:100%;margin:1em 0}th,td{vertical-align:top;padding:.2em .3em}div.illustration{text-align:center;page-break-inside:avoid}.caption{font-size:.85em;text-align:center}</style>\n</head><body>${body}</body></html>`;
    return { id: `s${index + 1}`, title, path, document };
  });
  const navItem = format === "EPUB3"
    ? '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
    : '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>';
  const spine = format === "EPUB3" ? `<spine>${sectionEntries.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>` : `<spine toc="ncx">${sectionEntries.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>`;
  const manifestSections = sectionEntries.map(({ id, path }) => `<item id="${id}" href="${xml(path)}" media-type="application/xhtml+xml"/>`).join("");
  const navigationItems = sectionEntries.map(({ path, title }) => `<li><a href="${xml(path)}">${xml(title)}</a></li>`).join("");
  const nav = format === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head>\n<body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${navigationItems}</ol></nav></body></html>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">\n<head><meta name="dtb:uid" content="${xml(identifier)}"/><meta name="dtb:depth" content="1"/>\n<meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head>\n<docTitle><text>${xml(title)}</text></docTitle><navMap>${sectionEntries.map(({ id, path, title }, index) => `<navPoint id="nav${index + 1}" playOrder="${index + 1}"><navLabel><text>${xml(title)}</text></navLabel><content src="${xml(path)}"/></navPoint>`).join("")}</navMap></ncx>`;
  const creator = author ? `<dc:creator>${xml(author)}</dc:creator>` : "";
  const coverMetadata = format === "EPUB2" && coverImageId ? `<meta name="cover" content="${coverImageId}"/>` : "";
  const commonMetadata = `<dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(title)}</dc:title>${creator}<dc:language>${xml(language)}</dc:language><dc:description>Converted locally from PDF, without OCR</dc:description>${coverMetadata}`;
  const packageDocument = format === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">\n<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n${commonMetadata}<meta property="dcterms:modified">${modified}</meta>\n</metadata><manifest>${navItem}\n${manifestSections}${imageManifest.join("")}</manifest>${spine}</package>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid">\n<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">${commonMetadata}</metadata>\n<manifest>${navItem}\n${manifestSections}${imageManifest.join("")}</manifest>\n<spine toc="ncx">${sectionEntries.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>${coverImageId ? `<guide><reference type="cover" title="Cover" href="${xml(sectionEntries[0]!.path)}"/></guide>` : ""}</package>`;

  const members: HubZipMember[] = [
    { name: "mimetype", bytes: encoder.encode("application/epub+zip"), method: "STORE" },
    { name: "META-INF/container.xml", bytes: encoder.encode('<?xml version="1.0" encoding="UTF-8"?>\n<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles>\n<rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>') },
    ...sectionEntries.map(({ path, document }) => ({ name: `OEBPS/${path}`, bytes: encoder.encode(document) })),
    ...imageMembers,
    { name: `OEBPS/${format === "EPUB3" ? "nav.xhtml" : "toc.ncx"}`, bytes: encoder.encode(nav) },
    { name: "OEBPS/package.opf", bytes: encoder.encode(packageDocument) },
  ];
  const result = writeHubZip(members);
  if (result.byteLength > MAX_OUTPUT_BYTES) throw new Error("Reflow EPUB exceeds the 32 MiB output limit.");
  return result;
}
