import { useState } from "react";
import { createTextEpub, fetchWebBook, type WebBookFormat } from "../tools/publicWebEpub";

function downloadEpub(bytes: Uint8Array, title: string): void {
  const safe = title.trim().replace(/[^a-zA-Z0-9 _-]/g, "_").slice(0, 100) || "Nooir-web-book";
  const copy = new Uint8Array(bytes.length); copy.set(bytes);
  const href = URL.createObjectURL(new Blob([copy.buffer], { type: "application/epub+zip" }));
  const link = document.createElement("a"); link.href = href; link.download = safe + ".epub"; link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

export default function WebBookConverter() {
  const [urls, setUrls] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [format, setFormat] = useState<WebBookFormat>("EPUB3");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function convert() {
    setError(""); setProgress(""); setBusy(true);
    try {
      const chapters = await fetchWebBook(urls.split(/\r?\n/), fetch, (done, total) => setProgress("Read " + done + " of " + total + " public chapter pages."));
      const bookTitle = title.trim() || chapters[0]?.title || "Nooir web book";
      const result = createTextEpub(chapters, bookTitle, format, author || chapters.find((chapter) => chapter.author)?.author || "");
      downloadEpub(result, bookTitle);
      setProgress("Created " + format + " with " + chapters.length + " chapter" + (chapters.length === 1 ? "" : "s") + ". It was saved from this browser.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Web pages could not be converted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-pane web-converter" aria-label="Web links and novels">
      <h3>Public web links → EPUB</h3>
      <p className="quiet">Paste one public article or chapter URL per line. Multiple links are combined into one reflowable EPUB in the order you provide.</p>
      <label className="field-label" htmlFor="web-chapter-urls">Public HTTPS links · up to 10</label>
      <textarea id="web-chapter-urls" rows={5} value={urls} onChange={(event) => setUrls(event.target.value)} placeholder="https://example.org/story/chapter-1&#10;https://example.org/story/chapter-2" spellCheck={false} />
      <div className="tool-control-grid web-metadata">
        <div><label className="field-label" htmlFor="web-book-title">Book title</label><input id="web-book-title" type="text" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Use the first page title" /></div>
        <div><label className="field-label" htmlFor="web-book-author">Author</label><input id="web-book-author" type="text" value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Use detected author where available" /></div>
        <div><label className="field-label" htmlFor="web-book-format">EPUB version</label><select id="web-book-format" value={format} onChange={(event) => setFormat(event.target.value as WebBookFormat)}><option value="EPUB3">EPUB 3 · modern</option><option value="EPUB2">EPUB 2 · classic</option></select></div>
      </div>
      <div className="notice notice-muted tool-honesty"><strong>Browser limits:</strong> pages must allow CORS and expose readable HTML without a login. No sign-in, paywall or JavaScript-only extraction is bypassed. This edition saves readable text only; images, chapter discovery, and sites that block CORS require a downloaded EPUB or manual chapter text.</div>
      {error && <div className="notice notice-warn" role="alert">{error}</div>}
      {progress && <div className="web-progress" role="status">{progress}</div>}
      <div className="tool-actions"><button className="button button-primary" type="button" disabled={busy || urls.trim().length === 0} onClick={() => void convert()}>{busy ? "Reading public pages…" : "Create local EPUB"}</button></div>
    </section>
  );
}
