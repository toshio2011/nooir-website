import { Readability } from "@mozilla/readability";
import { zipSync, type Zippable } from "fflate";

export type WebChapter = { title: string; author: string; paragraphs: string[] };
export type WebBookFormat = "EPUB2" | "EPUB3";
export const MAX_WEB_CHAPTERS = 10;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_CHAPTER_TEXT = 120_000;
const MAX_BOOK_TEXT = 1_000_000;

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.includes(":")) return true;
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  const octets = ipv4.slice(1).map(Number);
  if (octets.some((n) => n > 255)) return true;
  const [a, b] = octets;
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
    (a === 172 && b! >= 16 && b! <= 31) || (a === 192 && b === 168);
}
function checkedUrl(value: string): URL {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error("Enter a complete public HTTPS webpage URL."); }
  if (url.protocol !== "https:" || url.username || url.password || isPrivateHost(url.hostname)) {
    throw new Error("Only public HTTPS webpages are accepted. Local addresses, credentials, and HTTP URLs are blocked.");
  }
  url.hash = "";
  return url;
}
async function readHtmlBounded(response: Response): Promise<string> {
  const headerSize = Number(response.headers.get("content-length") || 0);
  if (headerSize > MAX_RESPONSE_BYTES) throw new Error("Webpage exceeds the 5 MiB browser extraction limit.");
  if (!response.body) throw new Error("Webpage returned no readable response body.");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let total = 0, html = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("Webpage exceeds the 5 MiB browser extraction limit.");
    }
    html += decoder.decode(value, { stream: true });
  }
  html += decoder.decode();
  return html;
}
function cleanParagraphs(html: string): string[] {
  const document = new DOMParser().parseFromString(html, "text/html");
  const blocks = Array.from(document.querySelectorAll("h1,h2,h3,h4,p,blockquote,li"));
  const paragraphs: string[] = [];
  for (const block of blocks) {
    if ((block.tagName === "BLOCKQUOTE" || block.tagName === "LI") && block.querySelector("p,blockquote,li")) continue;
    const value = (block.textContent || "").replace(/\s+/g, " ").trim();
    if (value.length >= 2 && value.length <= MAX_CHAPTER_TEXT) paragraphs.push(value);
    if (paragraphs.length > 2000) throw new Error("Webpage has too many text blocks for one chapter.");
  }
  if (!paragraphs.length) {
    const plain = (document.body.textContent || "").split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line.length > 1);
    paragraphs.push(...plain.slice(0, 2000));
  }
  return paragraphs;
}
export async function extractPublicChapter(urlText: string, fetcher: typeof fetch = fetch): Promise<WebChapter> {
  const requested = checkedUrl(urlText);
  let response: Response;
  try {
    response = await fetcher(requested.href, { mode: "cors", credentials: "omit", redirect: "follow", cache: "no-store" });
  } catch {
    throw new Error("Browser access was blocked. This site may not allow CORS; Nooir cannot bypass that restriction. Try a direct public chapter link or download an EPUB.");
  }
  if (!response.ok) throw new Error("Webpage request failed with status " + response.status + ".");
  const finalUrl = checkedUrl(response.url || requested.href);
  if (finalUrl.origin !== requested.origin) throw new Error("This webpage redirected to another origin; submit the final public chapter URL directly.");
  const contentType = response.headers.get("content-type") || "";
  if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) throw new Error("The link did not return an HTML webpage.");
  const html = await readHtmlBounded(response);
  const document = new DOMParser().parseFromString(html, "text/html");
  const article = new Readability(document).parse();
  if (!article || !article.textContent || article.textContent.trim().length < 40) {
    throw new Error("No readable public article text was found. JavaScript-only, locked, paywalled, and login-only pages are unsupported.");
  }
  const paragraphs = cleanParagraphs(article.content || "");
  const textSize = paragraphs.reduce((n, part) => n + part.length, 0);
  if (textSize < 40) throw new Error("The webpage did not contain enough readable text to form an EPUB chapter.");
  if (textSize > MAX_CHAPTER_TEXT) throw new Error("This chapter exceeds the 120,000 character extraction limit.");
  return {
    title: (article.title || finalUrl.pathname.split("/").pop() || "Chapter").slice(0, 160),
    author: (article.byline || "").slice(0, 120),
    paragraphs,
  };
}

function xml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function slug(value: string): string { return value.normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72) || "nooir-book"; }
export function createTextEpub(chapters: readonly WebChapter[], title: string, format: WebBookFormat, author = ""): Uint8Array {
  if (!chapters.length || chapters.length > MAX_WEB_CHAPTERS) throw new Error("Choose between 1 and 10 public chapter URLs.");
  const total = chapters.reduce((sum, chapter) => sum + chapter.paragraphs.reduce((n, p) => n + p.length, 0), 0);
  if (total > MAX_BOOK_TEXT) throw new Error("Combined webpage text exceeds the 1,000,000 character book limit.");
  const enc = new TextEncoder(), files: Zippable = {};
  files.mimetype = [enc.encode("application/epub+zip"), { level: 0 }];
  const manifest: string[] = [], spine: string[] = [], nav: string[] = [];
  chapters.forEach((chapter, index) => {
    const id = "chapter-" + (index + 1), filename = id + ".xhtml";
    const paras = chapter.paragraphs.map((text) => "<p>" + xml(text) + "</p>").join("");
    files["OEBPS/" + filename] = enc.encode(
      "<?xml version=\"1.0\" encoding=\"UTF-8\"?><html xmlns=\"http://www.w3.org/1999/xhtml\"><head><title>" + xml(chapter.title) + "</title><meta charset=\"utf-8\"/><style>body{font-family:serif;line-height:1.55;margin:1.2em}h1{font-size:1.4em}</style></head><body><h1>" + xml(chapter.title) + "</h1>" + paras + "</body></html>",
    );
    manifest.push("<item id=\"" + id + "\" href=\"" + filename + "\" media-type=\"application/xhtml+xml\"/>");
    spine.push("<itemref idref=\"" + id + "\"/>");
    nav.push("<li><a href=\"" + filename + "\">" + xml(chapter.title) + "</a></li>");
  });
  files["META-INF/container.xml"] = enc.encode("<?xml version=\"1.0\"?><container version=\"1.0\" xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"OEBPS/content.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles></container>");
  const bookId = "urn:uuid:" + crypto.randomUUID();
  const metadata = "<metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><dc:identifier id=\"bookid\">" + bookId + "</dc:identifier><dc:title>" + xml(title.slice(0, 160)) + "</dc:title><dc:creator>" + xml(author.slice(0, 120)) + "</dc:creator><dc:language>en</dc:language>";
  let opf: string;
  if (format === "EPUB3") {
    files["OEBPS/nav.xhtml"] = enc.encode("<?xml version=\"1.0\"?><html xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:epub=\"http://www.idpf.org/2007/ops\"><head><title>Contents</title></head><body><nav epub:type=\"toc\"><h1>Contents</h1><ol>" + nav.join("") + "</ol></nav></body></html>");
    manifest.push("<item id=\"nav\" href=\"nav.xhtml\" media-type=\"application/xhtml+xml\" properties=\"nav\"/>");
    opf = "<?xml version=\"1.0\"?><package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"bookid\" xml:lang=\"en\">" + metadata + "<meta property=\"dcterms:modified\">" + new Date().toISOString().replace(/\.\d{3}Z$/, "Z") + "</meta></metadata><manifest>" + manifest.join("") + "</manifest><spine page-progression-direction=\"ltr\">" + spine.join("") + "</spine></package>";
  } else {
    const points = chapters.map((chapter, index) => "<navPoint id=\"nav-" + (index + 1) + "\" playOrder=\"" + (index + 1) + "\"><navLabel><text>" + xml(chapter.title) + "</text></navLabel><content src=\"chapter-" + (index + 1) + ".xhtml\"/></navPoint>").join("");
    files["OEBPS/toc.ncx"] = enc.encode("<?xml version=\"1.0\" encoding=\"utf-8\"?><ncx xmlns=\"http://www.daisy.org/z3986/2005/ncx/\" version=\"2005-1\"><head><meta name=\"dtb:uid\" content=\"" + xml(bookId) + "\"/></head><docTitle><text>" + xml(title) + "</text></docTitle><navMap>" + points + "</navMap></ncx>");
    manifest.push("<item id=\"ncx\" href=\"toc.ncx\" media-type=\"application/x-dtbncx+xml\"/>");
    opf = "<?xml version=\"1.0\"?><package xmlns=\"http://www.idpf.org/2007/opf\" version=\"2.0\" unique-identifier=\"bookid\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><metadata><dc:identifier id=\"bookid\">" + bookId + "</dc:identifier><dc:title>" + xml(title) + "</dc:title><dc:creator>" + xml(author) + "</dc:creator><dc:language>en</dc:language></metadata><manifest>" + manifest.join("") + "</manifest><spine toc=\"ncx\" page-progression-direction=\"ltr\">" + spine.join("") + "</spine></package>";
  }
  files["OEBPS/content.opf"] = enc.encode(opf);
  const output = zipSync(files, { level: 6, mtime: new Date(2020, 0, 1) });
  if (output.byteLength > 32 * 1024 * 1024) throw new Error("Finished EPUB exceeds the 32 MiB web export limit.");
  return output;
}

export async function fetchWebBook(urls: readonly string[], fetcher: typeof fetch = fetch, onProgress: (done: number, total: number) => void = () => {}): Promise<WebChapter[]> {
  const cleaned = urls.map((url) => url.trim()).filter(Boolean);
  if (!cleaned.length || cleaned.length > MAX_WEB_CHAPTERS) throw new Error("Enter between 1 and 10 public article or chapter URLs, one per line.");
  const chapters: WebChapter[] = [];
  let total = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const chapter = await extractPublicChapter(cleaned[i]!, fetcher);
    total += chapter.paragraphs.reduce((n, text) => n + text.length, 0);
    if (total > MAX_BOOK_TEXT) throw new Error("Combined webpage text exceeds the 1,000,000 character book limit.");
    chapters.push(chapter);
    onProgress(i + 1, cleaned.length);
  }
  return chapters;
}
