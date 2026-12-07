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

/**
 * Build an EPUB2/3 reflow book from text-only PDF pages. This intentionally
 * rejects artwork in the caller; it never drops images or vector diagrams.
 */
export function createPdfTextReflowEpub(
  pages: readonly PdfTextLayoutPage[],
  metadata: { title?: string; author?: string },
  format: "EPUB2" | "EPUB3",
): Uint8Array {
  if (!pages.length || pages.length > MAX_PAGES) throw new Error("PDF reflow accepts 1–300 pages.");
  const overallTextLength = pages.reduce((total, page) => total + page.paragraphs.reduce((sum, paragraph) => sum + paragraph.text.length, 0), 0);
  if (overallTextLength === 0) throw new Error("PDF contains no extractable text. Choose image-based PDF conversion; OCR is not available.");
  let textCharacters = 0, previousPage = 0;
  type Section = { first: number; last: number; body: string };
  const sections: Section[] = [];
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
    if (page.graphicsOperations.length) {
      throw new Error(`PDF page ${page.pageNumber} contains artwork (${page.graphicsOperations.slice(0, 3).join(", ")}). Use image-based PDF conversion to preserve it.`);
    }
    const pageTextLength = page.paragraphs.reduce((sum, paragraph) => sum + paragraph.text.length, 0);
    if (pageTextLength < 45) throw new Error(`PDF page ${page.pageNumber} has too little extractable text for safe reflow. Use image-based PDF conversion to preserve it.`);
    textCharacters += Math.max(page.textCharacters, pageTextLength);
    if (textCharacters > MAX_TEXT) throw new Error("PDF text exceeds the 1,000,000 character reflow limit.");
    if (page.opensSection && pendingBody.length) finishSection();
    if (!pendingBody.length) pendingFirst = page.pageNumber;
    pendingLast = page.pageNumber;
    const pageBody = `<!-- source PDF page ${page.pageNumber} -->\n${page.paragraphs.map(({ text }) => `<p>${xml(text)}</p>`).join("\n")}`;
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
    const document = `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${language}"><head><title>${xml(title)}</title><meta name="viewport" content="width=device-width"/><style type="text/css">body{margin:4%;line-height:1.45;font-family:serif}p{margin:.7em 0}h1,h2,h3{break-after:avoid}img{display:block;max-width:100%;height:auto;margin:1em auto}figure{margin:1em 0;text-align:center}figcaption{font-size:.85em}pre{white-space:pre-wrap;overflow-wrap:anywhere}blockquote{margin:1em 4%}table{border-collapse:collapse;max-width:100%;width:100%;margin:1em 0}th,td{vertical-align:top;padding:.2em .3em}div.illustration{text-align:center;page-break-inside:avoid}.caption{font-size:.85em;text-align:center}</style></head><body>${section.body}</body></html>`;
    return { id: `s${index + 1}`, title, path, document };
  });
  const navItem = format === "EPUB3"
    ? '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
    : '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>';
  const spine = format === "EPUB3" ? `<spine>${sectionEntries.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>` : `<spine toc="ncx">${sectionEntries.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>`;
  const manifestSections = sectionEntries.map(({ id, path }) => `<item id="${id}" href="${xml(path)}" media-type="application/xhtml+xml"/>`).join("");
  const navigationItems = sectionEntries.map(({ path, title }) => `<li><a href="${xml(path)}">${xml(title)}</a></li>`).join("");
  const nav = format === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol>${navigationItems}</ol></nav></body></html>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${xml(identifier)}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>${xml(title)}</text></docTitle><navMap>${sectionEntries.map(({ id, path, title }, index) => `<navPoint id="nav${index + 1}" playOrder="${index + 1}"><navLabel><text>${xml(title)}</text></navLabel><content src="${xml(path)}"/></navPoint>`).join("")}</navMap></ncx>`;
  const packageDocument = format === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(title)}</dc:title>${author ? `<dc:creator>${xml(author)}</dc:creator>` : ""}<dc:language>${xml(language)}</dc:language><dc:description>Converted locally from PDF, without OCR</dc:description><meta property="dcterms:modified">${modified}</meta></metadata><manifest>${navItem}${manifestSections}</manifest>${spine}</package>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(title)}</dc:title>${author ? `<dc:creator>${xml(author)}</dc:creator>` : ""}<dc:language>${xml(language)}</dc:language><dc:description>Converted locally from PDF, without OCR</dc:description></metadata><manifest>${navItem}${manifestSections}</manifest>${spine}</package>`;

  const members: HubZipMember[] = [
    { name: "mimetype", bytes: encoder.encode("application/epub+zip"), method: "STORE" },
    { name: "META-INF/container.xml", bytes: encoder.encode('<?xml version="1.0" encoding="UTF-8"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>') },
    ...sectionEntries.map(({ path, document }) => ({ name: `OEBPS/${path}`, bytes: encoder.encode(document) })),
    { name: `OEBPS/${format === "EPUB3" ? "nav.xhtml" : "toc.ncx"}`, bytes: encoder.encode(nav) },
    { name: "OEBPS/package.opf", bytes: encoder.encode(packageDocument) },
  ];
  const result = writeHubZip(members);
  if (result.byteLength > MAX_OUTPUT_BYTES) throw new Error("Reflow EPUB exceeds the 32 MiB output limit.");
  return result;
}
