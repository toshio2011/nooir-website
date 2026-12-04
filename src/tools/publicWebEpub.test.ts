/* @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { unzipSync } from "fflate";
import { createTextEpub, extractPublicChapter, fetchWebBook } from "./publicWebEpub";

const page = "<!doctype html><html><head><title>Example story chapter</title></head><body><article><h1>First chapter</h1><p>This is a sufficiently long public chapter paragraph for Reader extraction.</p><p>A second paragraph stays in reading order and becomes selectable EPUB text.</p><script>document.cookie='bad'</script></article></body></html>";
const reply = () => new Response(page, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });

describe("public web links and novel chapter EPUB", () => {
  it("extracts readable text with an anonymous CORS fetch", async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request, _options?: RequestInit) => reply()) as typeof fetch;
    const chapter = await extractPublicChapter("https://stories.example/chapter/1", fetcher);
    expect(chapter.title).toMatch(/Example story chapter|First chapter/);
    expect(chapter.paragraphs.join(" ")).toContain("sufficiently long public chapter paragraph");
    expect(fetcher).toHaveBeenCalledWith("https://stories.example/chapter/1", expect.objectContaining({ mode: "cors", credentials: "omit", redirect: "follow" }));
  });

  it("combines pasted chapter URLs in input order and creates a reflowable EPUB 3", async () => {
    const progress: string[] = [];
    const chapters = await fetchWebBook(["https://stories.example/1", "https://stories.example/2"], async () => reply(), (done, total) => progress.push(done + "/" + total));
    const output = createTextEpub(chapters, "My story", "EPUB3", "Nooir Author");
    const files = unzipSync(output);
    expect(new TextDecoder().decode(files.mimetype)).toBe("application/epub+zip");
    expect(new TextDecoder().decode(files["OEBPS/content.opf"]).includes("version=\"3.0\"")).toBe(true);
    expect(new TextDecoder().decode(files["OEBPS/nav.xhtml"]).includes("chapter-2.xhtml")).toBe(true);
    expect(new TextDecoder().decode(files["OEBPS/chapter-1.xhtml"]).includes("sufficiently long public chapter paragraph")).toBe(true);
    expect(new TextDecoder().decode(files["OEBPS/chapter-1.xhtml"])).not.toContain("<script>");
    expect(progress).toEqual(["1/2", "2/2"]);
  });

  it("writes a classic EPUB 2 package with an NCX table of contents", () => {
    const output = createTextEpub([{ title: "One", author: "", paragraphs: ["A safe paragraph of readable text."] }], "Classic", "EPUB2");
    const files = unzipSync(output);
    const opf = new TextDecoder().decode(files["OEBPS/content.opf"]);
    expect(opf).toContain("version=\"2.0\"");
    expect(opf).toContain("toc=\"ncx\"");
    expect(files["OEBPS/toc.ncx"]).toBeTruthy();
  });

  it("rejects insecure, private, cross-origin redirected, and oversized inputs", async () => {
    const fetcher = vi.fn(async () => reply()) as typeof fetch;
    await expect(extractPublicChapter("http://stories.example/book", fetcher)).rejects.toThrow(/public HTTPS/);
    await expect(extractPublicChapter("https://127.0.0.1/admin", fetcher)).rejects.toThrow(/public HTTPS/);
    await expect(extractPublicChapter("https://stories.example@127.0.0.1/admin", fetcher)).rejects.toThrow(/public HTTPS/);
    expect(fetcher).not.toHaveBeenCalled();
    const redirected = vi.fn(async () => {
      const response = reply();
      Object.defineProperty(response, "url", { value: "https://other.example/chapter" });
      return response;
    }) as typeof fetch;
    await expect(extractPublicChapter("https://stories.example/chapter", redirected)).rejects.toThrow(/another origin/);
    const large = vi.fn(async () => new Response("x", { status: 200, headers: { "Content-Type": "text/html", "Content-Length": "6000000" } })) as typeof fetch;
    await expect(extractPublicChapter("https://stories.example/large", large)).rejects.toThrow(/5 MiB/);
  });

  it("reports CORS and login-only limits without attempting a bypass", async () => {
    const blocked = vi.fn(async () => { throw new TypeError("blocked"); }) as typeof fetch;
    await expect(extractPublicChapter("https://stories.example/private", blocked)).rejects.toThrow(/cannot bypass that restriction/);
    const empty = vi.fn(async () => new Response("<html><body><p>Sign in</p></body></html>", { headers: { "Content-Type": "text/html" } })) as typeof fetch;
    await expect(extractPublicChapter("https://stories.example/login", empty)).rejects.toThrow(/JavaScript-only, locked, paywalled/);
  });
});
