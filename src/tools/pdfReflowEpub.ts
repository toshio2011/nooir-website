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
  let textCharacters = 0, previousPage = 0;
  const paragraphs: string[] = [];
  for (const page of pages) {
    if (!Number.isInteger(page.pageNumber) || page.pageNumber <= previousPage) throw new Error("PDF reflow pages must remain in source order.");
    previousPage = page.pageNumber;
    if (page.graphicsOperations.length) {
      throw new Error(`PDF page ${page.pageNumber} contains artwork (${page.graphicsOperations.slice(0, 3).join(", ")}). Use image-based PDF conversion to preserve it.`);
    }
    textCharacters += Math.max(page.textCharacters, page.paragraphs.reduce((sum, paragraph) => sum + paragraph.text.length, 0));
    if (textCharacters > MAX_TEXT) throw new Error("PDF text exceeds the 1,000,000 character reflow limit.");
    paragraphs.push(...page.paragraphs.map(({ text }) => `<p>${xml(text)}</p>`));
  }
  if (!paragraphs.some((paragraph) => paragraph.length > 7)) {
    throw new Error("PDF contains no extractable text. Choose image-based PDF conversion; OCR is not available.");
  }

  const title = (metadata.title?.trim() || "Imported PDF").slice(0, 512);
  const author = (metadata.author?.trim() || "").slice(0, 512);
  const language = "en";
  const identifier = `urn:uuid:${crypto.randomUUID()}`;
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const navItem = format === "EPUB3"
    ? '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
    : '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>';
  const spine = format === "EPUB3" ? '<spine><itemref idref="body"/></spine>' : '<spine toc="ncx"><itemref idref="body"/></spine>';
  const nav = format === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol><li><a href="body.xhtml">${xml(title)}</a></li></ol></nav></body></html>`
    : `<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${xml(identifier)}"/></head><docTitle><text>${xml(title)}</text></docTitle><navMap><navPoint id="body" playOrder="1"><navLabel><text>${xml(title)}</text></navLabel><content src="body.xhtml"/></navPoint></navMap></ncx>`;
  const packageDocument = format === "EPUB3"
    ? `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${language}"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(title)}</dc:title>${author ? `<dc:creator>${xml(author)}</dc:creator>` : ""}<dc:language>${language}</dc:language><dc:description>Converted locally from PDF text; no OCR was used.</dc:description><meta property="dcterms:modified">${modified}</meta></metadata><manifest>${navItem}<item id="body" href="body.xhtml" media-type="application/xhtml+xml"/></manifest>${spine}</package>`
    : `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${xml(identifier)}</dc:identifier><dc:title>${xml(title)}</dc:title>${author ? `<dc:creator>${xml(author)}</dc:creator>` : ""}<dc:language>${language}</dc:language><dc:description>Converted locally from PDF text; no OCR was used.</dc:description></metadata><manifest>${navItem}<item id="body" href="body.xhtml" media-type="application/xhtml+xml"/></manifest>${spine}</package>`;

  const members: HubZipMember[] = [
    { name: "mimetype", bytes: encoder.encode("application/epub+zip"), method: "STORE" },
    { name: "META-INF/container.xml", bytes: encoder.encode('<?xml version="1.0" encoding="UTF-8"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>') },
    { name: "OEBPS/body.xhtml", bytes: encoder.encode(`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${language}"><head><title>${xml(title)}</title><meta charset="utf-8"/><style>body{font-family:serif;line-height:1.55;margin:1.2em}</style></head><body><h1>${xml(title)}</h1>${paragraphs.join("")}</body></html>`) },
    { name: `OEBPS/${format === "EPUB3" ? "nav.xhtml" : "toc.ncx"}`, bytes: encoder.encode(nav) },
    { name: "OEBPS/package.opf", bytes: encoder.encode(packageDocument) },
  ];
  const result = writeHubZip(members);
  if (result.byteLength > MAX_OUTPUT_BYTES) throw new Error("Reflow EPUB exceeds the 32 MiB output limit.");
  return result;
}
