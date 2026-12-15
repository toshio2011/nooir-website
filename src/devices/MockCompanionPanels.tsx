import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  deviceDateKeyFromInput,
  deviceFontOptions,
  deviceFontSizeOptions,
  deviceParagraphAlignmentOptions,
  MOCK_BOOKSHELF_PAGE_SIZE,
  deviceSleepScreenOptions,
  deviceThemeOptions,
  inputDateFromDeviceKey,
  type BookSort,
  type BulkBookPatch,
  type MockReaderApi,
  type MockReaderSettings,
  type ReadingStatus,
  type StatsPeriod,
} from "./mockReaderApi";

function useApiRevision(api: MockReaderApi): number {
  return useSyncExternalStore(api.subscribe, api.getRevision, api.getRevision);
}

function downloadLocalBlob(blob: Blob, name: string): void {
  const href = URL.createObjectURL(blob), anchor = document.createElement("a");
  anchor.href = href; anchor.download = name; document.body.append(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

function formatMinutes(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60), minutes = totalMinutes % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes} min`;
}

function dateLabel(date: number): string {
  if (!date) return "No trusted device date";
  const value = inputDateFromDeviceKey(date);
  if (!value) return "Invalid date key";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(Date.UTC(year!, month! - 1, day!)));
}

async function prepareLocalCover(file: File): Promise<string> {
  if (file.type !== "image/jpeg" && file.type !== "image/png") throw new Error("Choose a JPEG or PNG cover image.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Cover images must be 8 MiB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let width = 0, height = 0;
  if (file.type === "image/png" && bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    width = view.getUint32(16, false); height = view.getUint32(20, false);
  } else if (file.type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8) {
    const sof = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset++; continue; }
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++]!;
      if (marker === 0xd9 || marker === 0xda) break;
      const length = (bytes[offset]! << 8) | bytes[offset + 1]!;
      if (length < 2 || offset + length > bytes.length) break;
      if (sof.has(marker)) { height = (bytes[offset + 3]! << 8) | bytes[offset + 4]!; width = (bytes[offset + 5]! << 8) | bytes[offset + 6]!; break; }
      offset += length;
    }
  }
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > 12_000_000) throw new Error("Cover image dimensions must be valid and no larger than 12 megapixels.");

  let source: CanvasImageSource, sourceWidth: number, sourceHeight: number, dispose: () => void = () => {};
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    source = bitmap; sourceWidth = bitmap.width; sourceHeight = bitmap.height; dispose = () => bitmap.close();
  } else {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    try {
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("This browser could not decode the local cover image.")); image.src = objectUrl; });
    } catch (error) { URL.revokeObjectURL(objectUrl); throw error; }
    source = image; sourceWidth = image.naturalWidth; sourceHeight = image.naturalHeight; dispose = () => URL.revokeObjectURL(objectUrl);
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 384;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser cannot prepare a local cover preview.");
    context.fillStyle = "#eee9dd"; context.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / sourceWidth, canvas.height / sourceHeight);
    const drawWidth = Math.max(1, Math.round(sourceWidth * scale)), drawHeight = Math.max(1, Math.round(sourceHeight * scale));
    context.drawImage(source, (canvas.width - drawWidth) / 2, (canvas.height - drawHeight) / 2, drawWidth, drawHeight);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob || blob.size > 55 * 1024) throw new Error("The resized cover preview is still too large for the local storage budget. Choose a simpler image.");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("The local cover preview could not be read."));
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("The local cover preview could not be read."));
      reader.readAsDataURL(blob);
    });
    return dataUrl;
  } finally { dispose(); }
}

type PersonalDraft = { rating: string; favorite: boolean; tags: string; collections: string; review: string };
type StateDraft = { status: ReadingStatus; progress: string; startDate: string; finishDate: string };

export function MockBookshelf({ api }: { api: MockReaderApi }) {
  const revision = useApiRevision(api);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ReadingStatus | "all">("all");
  const [collection, setCollection] = useState("all");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [sort, setSort] = useState<BookSort>("title");
  const [page, setPage] = useState(0);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [bulkAuthor, setBulkAuthor] = useState("");
  const [bulkTitle, setBulkTitle] = useState("");
  const [bulkSynopsis, setBulkSynopsis] = useState({ mode: "keep" as "keep" | "set" | "clear", value: "" });
  const [bulkReview, setBulkReview] = useState({ mode: "keep" as "keep" | "set" | "clear", value: "" });
  const [bulkStatus, setBulkStatus] = useState<ReadingStatus | "">("");
  const [bulkProgress, setBulkProgress] = useState("");
  const [bulkStartDate, setBulkStartDate] = useState({ mode: "keep" as "keep" | "set" | "clear", value: "" });
  const [bulkFinishDate, setBulkFinishDate] = useState({ mode: "keep" as "keep" | "set" | "clear", value: "" });
  const [bulkRating, setBulkRating] = useState("");
  const [bulkFavorite, setBulkFavorite] = useState("");
  const [bulkTags, setBulkTags] = useState("");
  const [bulkCollections, setBulkCollections] = useState("");
  const [metadata, setMetadata] = useState({ title: "", author: "", synopsis: "" });
  const [reading, setReading] = useState<StateDraft>({ status: "New", progress: "0", startDate: "", finishDate: "" });
  const [personal, setPersonal] = useState<PersonalDraft>({ rating: "", favorite: false, tags: "", collections: "", review: "" });
  const [notice, setNotice] = useState("");
  const result = api.listBooks({ page, pageSize: MOCK_BOOKSHELF_PAGE_SIZE, query, status, collection, favoriteOnly, sort });
  const pageCount = Math.ceil(result.total / result.pageSize);
  const book = selectedPath ? api.getBook(selectedPath) : undefined;

  useEffect(() => {
    if (!book) return;
    setMetadata({ title: book.title, author: book.author, synopsis: book.synopsis });
    setReading({ status: book.status, progress: String(book.progress), startDate: inputDateFromDeviceKey(book.startDate), finishDate: inputDateFromDeviceKey(book.finishDate) });
    setPersonal({ rating: book.rating === null ? "" : String(book.rating), favorite: book.favorite, tags: book.tags.join(", "), collections: book.collections.join(", "), review: book.review });
  }, [selectedPath, revision]);

  function saveMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!book) return;
    try { api.updateBookMetadata(book.path, metadata); setNotice("Saved the simulated reader metadata override. The book file was not changed."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Metadata could not be saved."); }
  }
  function saveReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!book) return;
    try {
      api.updateReadingState(book.path, {
        status: reading.status, progress: Number(reading.progress),
        startDate: reading.startDate ? deviceDateKeyFromInput(reading.startDate) : 0,
        finishDate: reading.finishDate ? deviceDateKeyFromInput(reading.finishDate) : 0,
      });
      setNotice("Saved the simulated reading state. Page position and reading history were preserved.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Reading state could not be saved."); }
  }
  function savePersonal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!book) return;
    try {
      api.updatePersonalBookDetails(book.path, {
        rating: personal.rating ? Number(personal.rating) : null,
        favorite: personal.favorite,
        tags: personal.tags.split(",").map((value) => value.trim()).filter(Boolean),
        collections: personal.collections.split(",").map((value) => value.trim()).filter(Boolean),
        review: personal.review,
      });
      setNotice("Saved your personal details to this browser only.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Personal details could not be saved."); }
  }
  async function saveLocalCover(file: File | undefined) {
    if (!book || !file) return;
    setNotice("Preparing a bounded local cover preview…");
    try { api.updateLocalBookCover(book.path, await prepareLocalCover(file)); setNotice("Saved a small cover preview in this browser only. No device or server was contacted."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "The local cover preview could not be saved."); }
  }
  function toggleBulkSelection(path: string, checked: boolean) {
    if (checked && selectedPaths.size >= 100) { setNotice("Bulk editing is limited to 100 books at a time."); return; }
    const next = new Set(selectedPaths);
    if (checked) next.add(path); else next.delete(path);
    setSelectedPaths(next);
  }
  function selectVisibleBooks() {
    const next = new Set(selectedPaths);
    let limited = false;
    for (const item of result.books) {
      if (!next.has(item.path) && next.size >= 100) { limited = true; break; }
      next.add(item.path);
    }
    setSelectedPaths(next);
    if (limited) setNotice("Select up to 100 books. The current page was only partly added.");
  }
  function saveBulk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patch: BulkBookPatch = {};
    if (bulkTitle.trim()) patch.title = bulkTitle;
    if (bulkAuthor.trim()) patch.author = bulkAuthor;
    if (bulkSynopsis.mode === "set") patch.synopsis = bulkSynopsis.value;
    else if (bulkSynopsis.mode === "clear") patch.synopsis = "";
    if (bulkReview.mode === "set") patch.review = bulkReview.value;
    else if (bulkReview.mode === "clear") patch.review = "";
    if (bulkStatus) patch.status = bulkStatus;
    if (bulkProgress) patch.progress = Number(bulkProgress);
    if (bulkStartDate.mode === "set") patch.startDate = deviceDateKeyFromInput(bulkStartDate.value);
    else if (bulkStartDate.mode === "clear") patch.startDate = 0;
    if (bulkFinishDate.mode === "set") patch.finishDate = deviceDateKeyFromInput(bulkFinishDate.value);
    else if (bulkFinishDate.mode === "clear") patch.finishDate = 0;
    if (bulkRating) patch.rating = Number(bulkRating);
    if (bulkFavorite) patch.favorite = bulkFavorite === "yes";
    if (bulkTags.trim()) patch.tags = bulkTags.split(",").map((value) => value.trim()).filter(Boolean);
    if (bulkCollections.trim()) patch.collections = bulkCollections.split(",").map((value) => value.trim()).filter(Boolean);
    try {
      const count = api.bulkUpdateBooks([...selectedPaths], patch);
      setNotice(`Updated ${count} selected books in browser-local mock data.`);
      setSelectedPaths(new Set()); setBulkTitle(""); setBulkAuthor(""); setBulkSynopsis({ mode: "keep", value: "" }); setBulkReview({ mode: "keep", value: "" }); setBulkStatus(""); setBulkProgress(""); setBulkStartDate({ mode: "keep", value: "" }); setBulkFinishDate({ mode: "keep", value: "" }); setBulkRating(""); setBulkFavorite(""); setBulkTags(""); setBulkCollections("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Bulk edit could not be saved."); }
  }

  return <section className="reader-panel" aria-label="Simulated bookshelf">
    <div className="reader-panel-heading"><div><p className="eyebrow">SIMULATED FOLIO BOOKSHELF</p><h3>Bookshelf</h3></div><span className="pill pill-muted">{result.total} sample books</span></div>
    {api.hasInvalidLocalSnapshot() && <p className="device-feedback" role="alert">Saved browser-local demo data is unreadable. Fixture data is shown temporarily and edits are paused to preserve the saved bytes. Use “Clear local demo data” in Settings only if you want to discard it.</p>}
    <p className="quiet">Reader titles, authors and synopsis model Folio’s sidecar metadata override. Ratings, favorites, tags, collections and reviews are browser-local personal details. Nothing here edits an EPUB, XTC or XTCH file.</p>
    <div className="library-controls">
      <label>Search<input aria-label="Search simulated bookshelf" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Title, author or tag" /></label>
      <label>Status<select aria-label="Filter books by status" value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setPage(0); }}><option value="all">All statuses</option><option>New</option><option>Reading</option><option>On Hold</option><option>Finished</option></select></label>
      <label>Collection<select aria-label="Filter books by collection" value={collection} onChange={(event) => { setCollection(event.target.value); setPage(0); }}><option value="all">All collections</option>{api.collections().map((name) => <option key={name}>{name}</option>)}</select></label>
      <label>Sort<select aria-label="Sort simulated bookshelf" value={sort} onChange={(event) => { setSort(event.target.value as BookSort); setPage(0); }}><option value="title">Title</option><option value="author">Author</option><option value="progress">Progress</option><option value="rating">Rating</option></select></label>
      <label className="favorite-filter"><input type="checkbox" checked={favoriteOnly} onChange={(event) => { setFavoriteOnly(event.target.checked); setPage(0); }} /> Favorites only</label>
      <div className="library-view-toggle" role="group" aria-label="Bookshelf view"><button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")}>Grid</button><button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button></div>
    </div>
    <div className="bookshelf-selection-tools"><span>{selectedPaths.size} selected · browser-local bulk edit</span><button className="button button-secondary" type="button" onClick={selectVisibleBooks}>Select this page</button><button className="text-link" type="button" onClick={() => setSelectedPaths(new Set())} disabled={!selectedPaths.size}>Clear selection</button></div>
    {selectedPaths.size > 0 && <form className="bookshelf-bulk-form" onSubmit={saveBulk}>
      <strong>Bulk edit {selectedPaths.size} books</strong>
      <label>Set title<input value={bulkTitle} onChange={(event) => setBulkTitle(event.target.value)} placeholder="Blank keeps current" maxLength={160} /></label>
      <label>Set author<input value={bulkAuthor} onChange={(event) => setBulkAuthor(event.target.value)} placeholder="Blank keeps current" maxLength={120} /></label>
      <label>Synopsis action<select aria-label="Bulk synopsis action" value={bulkSynopsis.mode} onChange={(event) => setBulkSynopsis({ ...bulkSynopsis, mode: event.target.value as typeof bulkSynopsis.mode })}><option value="keep">Keep current</option><option value="set">Set text</option><option value="clear">Clear text</option></select>{bulkSynopsis.mode === "set" && <textarea aria-label="Bulk synopsis" value={bulkSynopsis.value} maxLength={2000} rows={2} onChange={(event) => setBulkSynopsis({ ...bulkSynopsis, value: event.target.value })} />}</label>
      <label>Review action<select aria-label="Bulk review action" value={bulkReview.mode} onChange={(event) => setBulkReview({ ...bulkReview, mode: event.target.value as typeof bulkReview.mode })}><option value="keep">Keep current</option><option value="set">Set text</option><option value="clear">Clear text</option></select>{bulkReview.mode === "set" && <textarea aria-label="Bulk review" value={bulkReview.value} maxLength={2000} rows={2} onChange={(event) => setBulkReview({ ...bulkReview, value: event.target.value })} />}</label>
      <label>Status<select value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value as ReadingStatus | "")}><option value="">Keep current</option><option>New</option><option>Reading</option><option>On Hold</option><option>Finished</option></select></label>
      <label>Progress (%)<input type="number" min="0" max="100" value={bulkProgress} onChange={(event) => setBulkProgress(event.target.value)} placeholder="Keep current" /></label>
      <label>Start date action<select aria-label="Bulk start date action" value={bulkStartDate.mode} onChange={(event) => setBulkStartDate({ ...bulkStartDate, mode: event.target.value as typeof bulkStartDate.mode })}><option value="keep">Keep current</option><option value="set">Set date</option><option value="clear">Clear date</option></select>{bulkStartDate.mode === "set" && <input aria-label="Bulk start date" type="date" required value={bulkStartDate.value} onChange={(event) => setBulkStartDate({ ...bulkStartDate, value: event.target.value })} />}</label>
      <label>Finish date action<select aria-label="Bulk finish date action" value={bulkFinishDate.mode} onChange={(event) => setBulkFinishDate({ ...bulkFinishDate, mode: event.target.value as typeof bulkFinishDate.mode })}><option value="keep">Keep current</option><option value="set">Set date</option><option value="clear">Clear date</option></select>{bulkFinishDate.mode === "set" && <input aria-label="Bulk finish date" type="date" required value={bulkFinishDate.value} onChange={(event) => setBulkFinishDate({ ...bulkFinishDate, value: event.target.value })} />}</label>
      <label>Rating<select value={bulkRating} onChange={(event) => setBulkRating(event.target.value)}><option value="">Keep current</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} stars</option>)}</select></label>
      <label>Favorite<select value={bulkFavorite} onChange={(event) => setBulkFavorite(event.target.value)}><option value="">Keep current</option><option value="yes">Set favorite</option><option value="no">Remove favorite</option></select></label>
      <label>Set tags<input value={bulkTags} onChange={(event) => setBulkTags(event.target.value)} placeholder="Comma separated; blank keeps current" /></label>
      <label>Set collections<input value={bulkCollections} onChange={(event) => setBulkCollections(event.target.value)} placeholder="Comma separated; blank keeps current" /></label>
      <p className="quiet">Choose at least one field. Dates stay unchanged unless their action is set or cleared. Page positions, counters, reviews and book files are preserved. Progress at 100% stays Finished until explicitly lowered.</p>
      <button className="button button-primary" type="submit">Apply bulk edit</button>
    </form>}
    <div className={`bookshelf-results bookshelf-${view}`}>
      {result.books.map((item) => <article className="book-card-entry" key={item.path}>
        <label className="book-selection-control"><input type="checkbox" aria-label={`Select ${item.title} for bulk editing`} checked={selectedPaths.has(item.path)} onChange={(event) => toggleBulkSelection(item.path, event.target.checked)} /> Select</label>
        <button className={`book-card tone-${item.coverTone} ${selectedPath === item.path ? "is-selected" : ""}`} type="button" aria-pressed={selectedPath === item.path} onClick={() => { setSelectedPath(item.path); setNotice(""); }}>
          {view === "grid" && (item.coverDataUrl ? <img className="local-book-cover" src={item.coverDataUrl} alt={`Local cover preview for ${item.title}`} loading="lazy" /> : <span className="synthetic-cover" aria-hidden="true"><small>NOOIR · SAMPLE</small><strong>{item.title}</strong><em>{item.author}</em></span>)}
          <span className="book-card-copy"><strong>{item.title}</strong><small>{item.author}</small><span>{item.status} · {item.progress}%</span><progress max="100" value={item.progress} aria-label={`${item.title} reading progress`} /></span>
        </button>
      </article>)}
    </div>
    <div className="bookshelf-pages"><span>{result.total ? `Page ${result.page + 1} of ${pageCount} · ${result.books.length} loaded` : "No matching books"}</span><button className="button button-secondary" type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0}>Previous</button><button className="button button-secondary" type="button" onClick={() => setPage((value) => Math.min(Math.max(0, pageCount - 1), value + 1))} disabled={page + 1 >= pageCount}>Next</button></div>
    {!book && notice && <p className="device-feedback" role="status">{notice}</p>}
    {book && <section className="book-editor" aria-label={`Edit ${book.title}`} key={book.path}>
      <div className="reader-panel-heading"><div><p className="eyebrow">BOOK DETAILS</p><h4>{book.title}</h4></div><button className="text-link" type="button" onClick={() => setSelectedPath(null)}>Close editor</button></div>
      <form className="book-editor-form" onSubmit={saveMetadata}>
        <h5>Reader metadata override</h5>
        <label>Title<input value={metadata.title} onChange={(event) => setMetadata({ ...metadata, title: event.target.value })} maxLength={160} /></label>
        <label>Author<input value={metadata.author} onChange={(event) => setMetadata({ ...metadata, author: event.target.value })} maxLength={120} /></label>
        <label className="span-all">Synopsis<textarea value={metadata.synopsis} onChange={(event) => setMetadata({ ...metadata, synopsis: event.target.value })} maxLength={2000} rows={3} /></label>
        <p className="quiet span-all">Saved as a reader-side override in this simulation, matching Folio’s metadata model. It does not rewrite the local book container.</p>
        <button className="button button-secondary" type="submit">Save reader metadata</button>
      </form>
      <section className="book-cover-editor" aria-label="Local cover preview">
        <h5>Cover image · this browser only</h5>
        {book.coverDataUrl && <img className="local-book-cover editor-cover-preview" src={book.coverDataUrl} alt={`Local cover preview for ${book.title}`} />}
        <label>Replace local cover image<input aria-label="Choose local cover image" type="file" accept="image/jpeg,image/png" onChange={(event) => { void saveLocalCover(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} /></label>
        {book.coverDataUrl && <button className="button button-secondary" type="button" onClick={() => { try { api.removeLocalBookCover(book.path); setNotice("Removed the cover preview from this browser."); } catch (error) { setNotice(error instanceof Error ? error.message : "The cover preview could not be removed."); } }}>Remove local cover</button>}
        <p className="quiet">A JPEG/PNG is checked, resized to 256 × 384 and stored as a small browser-local preview. The total cover budget is 20 images and 1.4 MB of encoded data. This does not change the book file or upload to the reader.</p>
      </section>
      <form className="book-editor-form" onSubmit={saveReading}>
        <h5>Reading state</h5>
        <label>Status<select value={reading.status} onChange={(event) => setReading({ ...reading, status: event.target.value as ReadingStatus })}><option>New</option><option>Reading</option><option>On Hold</option><option>Finished</option></select></label>
        <label>Progress (%)<input type="number" min="0" max="100" value={reading.progress} onChange={(event) => setReading({ ...reading, progress: event.target.value })} /></label>
        <label>Start date<input type="date" value={reading.startDate} onChange={(event) => setReading({ ...reading, startDate: event.target.value })} /></label>
        <label>Finish date<input type="date" value={reading.finishDate} onChange={(event) => setReading({ ...reading, finishDate: event.target.value })} /></label>
        <p className="quiet span-all">Dates use the reader’s numeric local date key. `0` means no trusted date; the browser date is never inserted automatically. Position: page {book.currentPage} of {book.totalPages}. Current fixture counters: {book.sessions} sessions · {formatMinutes(book.readingSeconds)}.</p>
        <button className="button button-secondary" type="submit">Save reading state</button>
        <button className="text-link reset-reading" type="button" onClick={() => { if (window.confirm(`Reset progress, dates and per-book counters for “${book.title}”? This cannot be undone. Calendar history remains.`)) { try { api.resetReadingProgress(book.path); setNotice("Reset this book’s reading state. Aggregate journal history remains."); } catch (error) { setNotice(error instanceof Error ? error.message : "Progress reset failed."); } } }}>Reset reading progress…</button>
      </form>
      <form className="book-editor-form" onSubmit={savePersonal}>
        <h5>Personal details · this browser only</h5>
        <label>Rating<select value={personal.rating} onChange={(event) => setPersonal({ ...personal, rating: event.target.value })}><option value="">No rating</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} star{value > 1 ? "s" : ""}</option>)}</select></label>
        <label className="personal-favorite"><input type="checkbox" checked={personal.favorite} onChange={(event) => setPersonal({ ...personal, favorite: event.target.checked })} /> Favorite</label>
        <label>Tags<input value={personal.tags} onChange={(event) => setPersonal({ ...personal, tags: event.target.value })} placeholder="Separate with commas" /></label>
        <label>Collections<input value={personal.collections} onChange={(event) => setPersonal({ ...personal, collections: event.target.value })} placeholder="Separate with commas" /></label>
        <label className="span-all">Review<textarea value={personal.review} onChange={(event) => setPersonal({ ...personal, review: event.target.value })} maxLength={2000} rows={3} /></label>
        <button className="button button-secondary" type="submit">Save personal details</button>
      </form>
      {notice && <p className="device-feedback" role="status">{notice}</p>}
    </section>}
  </section>;
}

export function MockJournal({ api }: { api: MockReaderApi }) {
  const revision = useApiRevision(api);
  const [period, setPeriod] = useState<StatsPeriod>("weekly");
  const [todoTitle, setTodoTitle] = useState("");
  const [selectedBook, setSelectedBook] = useState("/Books/Synthetic Sample.epub");
  const [quote, setQuote] = useState("");
  const [note, setNote] = useState("");
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [todoEditId, setTodoEditId] = useState<string | null>(null);
  const [todoDraft, setTodoDraft] = useState("");
  const [notice, setNotice] = useState("");
  const summary = api.stats(period);
  const days = api.listDays();
  const calendar = api.calendar();
  const clips = api.clips();
  const todos = api.todos();
  void revision;

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { api.addTodo(todoTitle); setTodoTitle(""); setNotice("Added a task to the local simulation."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Task could not be added."); }
  }
  function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { api.addPersonalNote({ bookPath: selectedBook, quote, note, page: api.getBook(selectedBook)?.currentPage ?? 0 }); setQuote(""); setNote(""); setNotice("Saved a local simulated highlight and note."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Note could not be saved."); }
  }
  function saveClipEdit(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      api.updatePersonalNote(id, { quote: String(data.get("quote") ?? ""), note: String(data.get("note") ?? "") });
      setEditingClipId(null); setNotice("Updated the local highlight and note.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Note could not be updated."); }
  }
  function saveTodoEdit(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    try { api.updateTodo(id, todoDraft); setTodoEditId(null); setNotice("Updated the local To-Do task."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Task could not be updated."); }
  }

  return <section className="reader-panel" aria-label="Simulated reading journal">
    <div className="reader-panel-heading"><div><p className="eyebrow">LOCAL DEMO DATA</p><h3>Reading Journal</h3></div><span className="pill pill-muted">No network activity</span></div>
    <p className="quiet">The fixture uses Folio-style numeric device date keys. `0` means the device had no trusted date. Calendar rows, notes and task changes stay in browser storage; the firmware API has no clipping/review endpoint in this audited version.</p>
    <div className="journal-period" role="group" aria-label="Statistics period">{(["daily", "weekly", "monthly", "yearly"] as const).map((value) => <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)}>{value}</button>)}</div>
    <div className="journal-stat-grid">
      <article><small>{period} reading</small><strong>{formatMinutes(summary.seconds)}</strong></article>
      <article><small>Sessions</small><strong>{summary.sessions}</strong></article>
      <article><small>Pages turned</small><strong>{summary.pages}</strong></article>
      <article><small>Active days</small><strong>{summary.activeDays}</strong></article>
      <article><small>Current streak</small><strong>{summary.currentStreak} days</strong></article>
      <article><small>Longest streak</small><strong>{summary.longestStreak} days</strong></article>
      <article><small>Books started</small><strong>{summary.booksStarted}</strong></article>
      <article><small>Books finished</small><strong>{summary.booksFinished}</strong></article>
    </div>
    <h4>Reading calendar · last 35 device dates</h4>
    <div className="reading-heatmap" aria-label="Reading activity heatmap">{calendar.map((day) => <span key={day.date} className={`heat-${day.intensity}`} title={`${dateLabel(day.date)} · ${formatMinutes(day.seconds)}`} aria-label={`${dateLabel(day.date)}, ${formatMinutes(day.seconds)}`} />)}</div>
    <h4>Reading history</h4>
    <div className="journal-table-wrap"><table className="journal-table"><thead><tr><th>Date</th><th>Time</th><th>Sessions</th><th>Pages</th></tr></thead><tbody>{days.map((day) => <tr key={day.date}><th>{dateLabel(day.date)}</th><td>{formatMinutes(day.seconds)}</td><td>{day.sessions}</td><td>{day.pages}</td></tr>)}</tbody></table></div>
    <div className="journal-section-grid">
      <section><h4>Highlights and notes · local overlay</h4><ul className="journal-note-list">{clips.map((clip) => <li key={clip.id}>{editingClipId === clip.id ? <form className="journal-inline-form" onSubmit={(event) => saveClipEdit(event, clip.id)}><label>Highlight<input name="quote" defaultValue={clip.quote} required maxLength={500} /></label><label>Note<input name="note" defaultValue={clip.note} maxLength={1000} /></label><button className="button button-secondary" type="submit">Save note</button><button className="text-link" type="button" onClick={() => setEditingClipId(null)}>Cancel</button></form> : <><blockquote>{clip.quote}</blockquote><small>{api.getBook(clip.bookPath)?.title ?? clip.bookPath} · page {clip.page} · {dateLabel(clip.date)}</small>{clip.note && <p>{clip.note}</p>}<div className="journal-note-actions"><button className="text-link" type="button" onClick={() => setEditingClipId(clip.id)}>Edit</button><button className="text-link" type="button" onClick={() => { try { api.deletePersonalNote(clip.id); setNotice("Deleted the local highlight and note."); } catch (error) { setNotice(error instanceof Error ? error.message : "Note could not be deleted."); } }}>Delete</button></div></>}</li>)}</ul>
        <form className="journal-inline-form" onSubmit={addNote}><label>Book<select value={selectedBook} onChange={(event) => setSelectedBook(event.target.value)}>{api.listBooks({ pageSize: 100 }).books.map((book) => <option key={book.path} value={book.path}>{book.title}</option>)}</select></label><label>Highlight<input value={quote} onChange={(event) => setQuote(event.target.value)} required maxLength={500} /></label><label>Note<input value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} /></label><button className="button button-secondary" type="submit">Save note</button></form>
      </section>
      <section><h4>To-Do</h4><div className="todo-toolbar"><span>{todos.filter((todo) => !todo.done).length} open · {todos.filter((todo) => todo.done).length} done</span><button className="text-link" type="button" disabled={!todos.some((todo) => todo.done)} onClick={() => { const removed = api.clearCompletedTodos(); setNotice(`Removed ${removed} completed local tasks.`); }}>Clear completed</button></div><ul className="journal-todo-list">{todos.map((todo, index) => <li key={todo.id}>{todoEditId === todo.id ? <form className="journal-inline-form" onSubmit={(event) => saveTodoEdit(event, todo.id)}><label>Edit task<input value={todoDraft} onChange={(event) => setTodoDraft(event.target.value)} required maxLength={256} /></label><button className="button button-secondary" type="submit">Save task</button><button className="text-link" type="button" onClick={() => setTodoEditId(null)}>Cancel</button></form> : <><label><input type="checkbox" checked={todo.done} onChange={() => api.toggleTodo(todo.id)} /> <span className={todo.done ? "is-done" : ""}>{todo.title}</span></label><div className="todo-actions"><button type="button" aria-label={`${todo.priority ? "Remove" : "Add"} priority for ${todo.title}`} aria-pressed={todo.priority > 0} onClick={() => api.toggleTodoPriority(todo.id)}>{todo.priority ? "★" : "☆"}</button><button type="button" aria-label={`Move ${todo.title} up`} disabled={index === 0} onClick={() => api.moveTodo(todo.id, -1)}>↑</button><button type="button" aria-label={`Move ${todo.title} down`} disabled={index === todos.length - 1} onClick={() => api.moveTodo(todo.id, 1)}>↓</button><button type="button" className="text-link" onClick={() => { setTodoDraft(todo.title); setTodoEditId(todo.id); }}>Edit</button><button type="button" className="text-link" onClick={() => api.deleteTodo(todo.id)}>Delete</button></div></>}</li>)}</ul><form className="journal-inline-form" onSubmit={addTask}><label>Add a task<input value={todoTitle} onChange={(event) => setTodoTitle(event.target.value)} required maxLength={256} /></label><button className="button button-secondary" type="submit">Add</button></form></section>
    </div>
    <div className="journal-export-actions"><button className="button button-secondary" type="button" onClick={() => downloadLocalBlob(api.exportStatistics(period), `nooir-demo-statistics-${period}.json`)}>Export statistics JSON</button><button className="button button-secondary" type="button" onClick={() => downloadLocalBlob(api.exportJournal(), "nooir-demo-journal.json")}>Export journal JSON</button></div>
    {notice && <p className="device-feedback" role="status">{notice}</p>}
  </section>;
}

export function MockReaderSettings({ api }: { api: MockReaderApi }) {
  const revision = useApiRevision(api);
  const [draft, setDraft] = useState<MockReaderSettings>(() => api.getSettings());
  const [notice, setNotice] = useState("");
  useEffect(() => { setDraft(api.getSettings()); }, [api, revision]);
  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { api.updateSettings(draft); setNotice("Saved simulated reader settings locally."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Settings could not be saved."); }
  }
  return <section className="reader-panel" aria-label="Simulated reader settings">
    <div className="reader-panel-heading"><div><p className="eyebrow">CAPABILITY-GATED DEMO</p><h3>Reader Settings</h3></div><span className="pill pill-muted">Folio fixture</span></div>
    {api.hasInvalidLocalSnapshot() && <p className="device-feedback" role="alert">Saved browser-local demo data is unreadable. The app is showing generated fixtures and will not overwrite the saved state. Clear local demo data only to discard it and restart.</p>}
    <p className="quiet">Controls below correspond to keys in Folio’s audited Settings API and web settings list. These values change only the local mock. Installed fonts and wallpaper files are managed by firmware; their upload flows are not imitated.</p>
    <form className="reader-settings-form" onSubmit={saveSettings}>
      <fieldset><legend>Typography</legend><label>Font family<select value={draft.fontFamily} onChange={(event) => setDraft({ ...draft, fontFamily: Number(event.target.value) })}>{deviceFontOptions.map((option, index) => <option key={option} value={index} disabled={index === 1}>{option}</option>)}</select></label><label>Font size<select value={draft.fontSize} onChange={(event) => setDraft({ ...draft, fontSize: Number(event.target.value) })}>{deviceFontSizeOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><label>Line spacing · {draft.lineSpacing}%<input type="range" min="70" max="200" step="1" value={draft.lineSpacing} onChange={(event) => setDraft({ ...draft, lineSpacing: Number(event.target.value) })} /></label><label>Screen margin · {draft.screenMargin}<input type="range" min="5" max="40" step="5" value={draft.screenMargin} onChange={(event) => setDraft({ ...draft, screenMargin: Number(event.target.value) })} /></label><label>Paragraph alignment<select value={draft.paragraphAlignment} onChange={(event) => setDraft({ ...draft, paragraphAlignment: Number(event.target.value) })}>{deviceParagraphAlignmentOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><label className="reader-setting-toggle"><input type="checkbox" checked={draft.embeddedStyle} onChange={(event) => setDraft({ ...draft, embeddedStyle: event.target.checked })} /> Use embedded EPUB styles</label><label className="reader-setting-toggle"><input type="checkbox" checked={draft.readerDarkMode} onChange={(event) => setDraft({ ...draft, readerDarkMode: event.target.checked })} /> Reader dark mode</label><label className="reader-setting-toggle"><input type="checkbox" checked={draft.hyphenationEnabled} onChange={(event) => setDraft({ ...draft, hyphenationEnabled: event.target.checked })} /> Hyphenation</label><p className="quiet">Ranges follow the audited Folio Settings API. Noto Sans is a firmware legacy value that resolves to Serif; the no-op choice is disabled.</p></fieldset>
      <fieldset><legend>Appearance and sleep screen</legend><label>Interface theme<select value={draft.uiTheme} onChange={(event) => setDraft({ ...draft, uiTheme: Number(event.target.value) })}>{deviceThemeOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><label>Sleep-screen mode<select value={draft.sleepScreen} onChange={(event) => setDraft({ ...draft, sleepScreen: Number(event.target.value) })}>{deviceSleepScreenOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><p className="quiet">The seven options match the public settings list. Custom images are device-managed and are not uploaded here.</p></fieldset>
      <fieldset><legend>Status bar</legend><label className="reader-setting-toggle"><input type="checkbox" checked={draft.statusBarBattery} onChange={(event) => setDraft({ ...draft, statusBarBattery: event.target.checked })} /> Show battery</label><label className="reader-setting-toggle"><input type="checkbox" checked={draft.statusBarBookProgressPercentage} onChange={(event) => setDraft({ ...draft, statusBarBookProgressPercentage: event.target.checked })} /> Show book progress</label><label>Clock position<select value={draft.statusBarClock} onChange={(event) => setDraft({ ...draft, statusBarClock: Number(event.target.value) })}><option value={0}>Hidden</option><option value={1}>Left</option><option value={2}>Right</option></select></label><label>Progress bar<select value={draft.statusBarProgressBar} onChange={(event) => setDraft({ ...draft, statusBarProgressBar: Number(event.target.value) })}><option value={0}>Book</option><option value={1}>Chapter</option><option value={2}>Hidden</option></select></label><label>Title display<select value={draft.statusBarTitle} onChange={(event) => setDraft({ ...draft, statusBarTitle: Number(event.target.value) })}><option value={0}>Book title</option><option value={1}>Chapter title</option><option value={2}>Hidden</option></select></label></fieldset>
      <button className="button button-primary" type="submit" disabled={!api.hasCapability("settings.write")}>Save settings locally</button>
    </form>
    <p className="device-local-note">Read capability: {String(api.hasCapability("settings.read"))} · write capability: {String(api.hasCapability("settings.write"))}. These are fixture capabilities, not a connected-device claim.</p>
    {api.hasInvalidLocalSnapshot() && <button className="button button-secondary" type="button" onClick={() => { try { downloadLocalBlob(api.exportUnreadableLocalSnapshot(), "nooir-local-state-recovery.json"); setNotice("Downloaded the original browser-local snapshot. It was not sent to a server or changed."); } catch (error) { setNotice(error instanceof Error ? error.message : "The snapshot could not be downloaded."); } }}>Download unreadable local data</button>}
    <button className="text-link clear-demo-data" type="button" onClick={() => { if (window.confirm("Clear local mock books, reading notes, settings, tasks, and queued transfers?")) { try { api.clearLocalData(); setNotice("Cleared local mock reader data."); } catch (error) { setNotice(error instanceof Error ? error.message : "Local demo data could not be cleared."); } } }}>Clear local demo data…</button>
    {notice && <p className="device-feedback" role="status">{notice}</p>}
  </section>;
}

export function MockTransfers({ api }: { api: MockReaderApi }) {
  const jobs = api.transfers();
  const revision = useApiRevision(api);
  void revision;
  return <section className="mock-transfer-panel" aria-label="Simulated transfer queue">
    <div className="reader-panel-heading"><div><p className="eyebrow">LOCAL SIMULATION</p><h4>Transfer queue</h4></div><span className="pill pill-muted">{jobs.length} / 30</span></div>
    <p className="quiet">Progress describes a local simulation that adds file metadata only. No book bytes leave the browser or reach a reader.</p>
    {jobs.length === 0 ? <p className="device-empty">No simulated transfers are queued.</p> : <ul className="mock-transfer-list">{jobs.map((job) => <MockTransferRow key={job.id} api={api} job={job} />)}</ul>}
  </section>;
}

function MockTransferRow({ api, job }: { api: MockReaderApi; job: ReturnType<MockReaderApi["transfers"]>[number] }) {
  useEffect(() => {
    if (job.state !== "Transferring") return;
    const timer = window.setInterval(() => { try { api.advanceTransfer(job.id, 0.2); } catch { /* Status will be refreshed from the API model. */ } }, 250);
    return () => {
      window.clearInterval(timer);
      const latest = api.transfers().find((item) => item.id === job.id);
      if (latest?.state === "Transferring") { try { api.interruptTransfer(job.id); } catch { /* Already completed or cancelled. */ } }
    };
  }, [api, job.id, job.state]);
  return <li>
    <div className="mock-transfer-summary"><strong>{job.name}</strong><span>{job.state}</span></div>
    <progress max="1" value={job.progress} aria-label={`${job.name} simulated transfer progress`} />
    {job.integrity && <small>SHA-256 hashes computed for {job.integrity.chunkHashes.length} bounded chunks · integrity snapshot only</small>}
    <small>{job.message} · {job.destination} · {job.sizeBytes.toLocaleString()} simulated bytes</small>
    <div className="mock-transfer-actions">{job.state === "Queued" && <button className="button button-secondary" type="button" onClick={() => api.startTransfer(job.id)}>Start</button>}{job.state === "Transferring" && <button className="button button-secondary" type="button" onClick={() => api.cancelTransfer(job.id)}>Cancel</button>}{(job.state === "Cancelled" || job.state === "Error") && <button className="button button-secondary" type="button" onClick={() => api.retryTransfer(job.id)}>Retry</button>}</div>
  </li>;
}
