import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  deviceDateKeyFromInput,
  deviceFontOptions,
  deviceFontSizeOptions,
  MOCK_BOOKSHELF_PAGE_SIZE,
  deviceSleepScreenOptions,
  deviceThemeOptions,
  inputDateFromDeviceKey,
  type BookSort,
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

type PersonalDraft = { rating: string; favorite: boolean; tags: string; collections: string; review: string };
type StateDraft = { status: ReadingStatus; progress: string; startDate: string; finishDate: string };

export function MockBookshelf({ api }: { api: MockReaderApi }) {
  const revision = useApiRevision(api);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ReadingStatus | "all">("all");
  const [collection, setCollection] = useState("all");
  const [sort, setSort] = useState<BookSort>("title");
  const [page, setPage] = useState(0);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [metadata, setMetadata] = useState({ title: "", author: "", synopsis: "" });
  const [reading, setReading] = useState<StateDraft>({ status: "New", progress: "0", startDate: "", finishDate: "" });
  const [personal, setPersonal] = useState<PersonalDraft>({ rating: "", favorite: false, tags: "", collections: "", review: "" });
  const [notice, setNotice] = useState("");
  const result = api.listBooks({ page, pageSize: MOCK_BOOKSHELF_PAGE_SIZE, query, status, collection, sort });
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

  return <section className="reader-panel" aria-label="Simulated bookshelf">
    <div className="reader-panel-heading"><div><p className="eyebrow">SIMULATED FOLIO BOOKSHELF</p><h3>Bookshelf</h3></div><span className="pill pill-muted">{result.total} sample books</span></div>
    <p className="quiet">Reader titles, authors and synopsis model Folio’s sidecar metadata override. Ratings, favorites, tags, collections and reviews are browser-local personal details. Nothing here edits an EPUB, XTC or XTCH file.</p>
    <div className="library-controls">
      <label>Search<input aria-label="Search simulated bookshelf" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Title, author or tag" /></label>
      <label>Status<select aria-label="Filter books by status" value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setPage(0); }}><option value="all">All statuses</option><option>New</option><option>Reading</option><option>On Hold</option><option>Finished</option></select></label>
      <label>Collection<select aria-label="Filter books by collection" value={collection} onChange={(event) => { setCollection(event.target.value); setPage(0); }}><option value="all">All collections</option>{api.collections().map((name) => <option key={name}>{name}</option>)}</select></label>
      <label>Sort<select aria-label="Sort simulated bookshelf" value={sort} onChange={(event) => { setSort(event.target.value as BookSort); setPage(0); }}><option value="title">Title</option><option value="author">Author</option><option value="progress">Progress</option><option value="rating">Rating</option></select></label>
      <div className="library-view-toggle" role="group" aria-label="Bookshelf view"><button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")}>Grid</button><button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button></div>
    </div>
    <div className={`bookshelf-results bookshelf-${view}`}>
      {result.books.map((item) => <button className={`book-card tone-${item.coverTone} ${selectedPath === item.path ? "is-selected" : ""}`} key={item.path} type="button" aria-pressed={selectedPath === item.path} onClick={() => { setSelectedPath(item.path); setNotice(""); }}>
        {view === "grid" && <span className="synthetic-cover" aria-hidden="true"><small>NOOIR · SAMPLE</small><strong>{item.title}</strong><em>{item.author}</em></span>}
        <span className="book-card-copy"><strong>{item.title}</strong><small>{item.author}</small><span>{item.status} · {item.progress}%</span><progress max="100" value={item.progress} aria-label={`${item.title} reading progress`} /></span>
      </button>)}
    </div>
    <div className="bookshelf-pages"><span>{result.total ? `Page ${result.page + 1} of ${pageCount} · ${result.books.length} loaded` : "No matching books"}</span><button className="button button-secondary" type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0}>Previous</button><button className="button button-secondary" type="button" onClick={() => setPage((value) => Math.min(Math.max(0, pageCount - 1), value + 1))} disabled={page + 1 >= pageCount}>Next</button></div>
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
      <section><h4>Highlights and notes · local overlay</h4><ul className="journal-note-list">{clips.map((clip) => <li key={clip.id}><blockquote>{clip.quote}</blockquote><small>{api.getBook(clip.bookPath)?.title ?? clip.bookPath} · page {clip.page} · {dateLabel(clip.date)}</small>{clip.note && <p>{clip.note}</p>}</li>)}</ul>
        <form className="journal-inline-form" onSubmit={addNote}><label>Book<select value={selectedBook} onChange={(event) => setSelectedBook(event.target.value)}>{api.listBooks({ pageSize: 100 }).books.map((book) => <option key={book.path} value={book.path}>{book.title}</option>)}</select></label><label>Highlight<input value={quote} onChange={(event) => setQuote(event.target.value)} required maxLength={500} /></label><label>Note<input value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} /></label><button className="button button-secondary" type="submit">Save note</button></form>
      </section>
      <section><h4>To-Do</h4><ul className="journal-todo-list">{todos.map((todo) => <li key={todo.id}><label><input type="checkbox" checked={todo.done} onChange={() => api.toggleTodo(todo.id)} /> <span className={todo.done ? "is-done" : ""}>{todo.title}</span></label><button type="button" className="text-link" onClick={() => api.deleteTodo(todo.id)}>Delete</button></li>)}</ul><form className="journal-inline-form" onSubmit={addTask}><label>Add a task<input value={todoTitle} onChange={(event) => setTodoTitle(event.target.value)} required maxLength={120} /></label><button className="button button-secondary" type="submit">Add</button></form></section>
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
    <p className="quiet">Controls below correspond to keys in Folio’s audited Settings API and web settings list. These values change only the local mock. Installed fonts and wallpaper files are managed by firmware; their upload flows are not imitated.</p>
    <form className="reader-settings-form" onSubmit={saveSettings}>
      <fieldset><legend>Typography</legend><label>Font family<select value={draft.fontFamily} onChange={(event) => setDraft({ ...draft, fontFamily: Number(event.target.value) })}>{deviceFontOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><label>Font size<select value={draft.fontSize} onChange={(event) => setDraft({ ...draft, fontSize: Number(event.target.value) })}>{deviceFontSizeOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><p className="quiet">Only built-in synthetic font choices are shown. Open the reader’s Fonts page to manage actual font files.</p></fieldset>
      <fieldset><legend>Appearance and sleep screen</legend><label>Interface theme<select value={draft.uiTheme} onChange={(event) => setDraft({ ...draft, uiTheme: Number(event.target.value) })}>{deviceThemeOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><label>Sleep-screen mode<select value={draft.sleepScreen} onChange={(event) => setDraft({ ...draft, sleepScreen: Number(event.target.value) })}>{deviceSleepScreenOptions.map((option, index) => <option key={option} value={index}>{option}</option>)}</select></label><p className="quiet">Selecting a custom image mode does not upload or choose a wallpaper.</p></fieldset>
      <fieldset><legend>Status bar</legend><label className="reader-setting-toggle"><input type="checkbox" checked={draft.statusBarBattery} onChange={(event) => setDraft({ ...draft, statusBarBattery: event.target.checked })} /> Show battery</label><label className="reader-setting-toggle"><input type="checkbox" checked={draft.statusBarBookProgressPercentage} onChange={(event) => setDraft({ ...draft, statusBarBookProgressPercentage: event.target.checked })} /> Show book progress</label><label>Clock position<select value={draft.statusBarClock} onChange={(event) => setDraft({ ...draft, statusBarClock: Number(event.target.value) })}><option value={0}>Hidden</option><option value={1}>Left</option><option value={2}>Right</option></select></label></fieldset>
      <button className="button button-primary" type="submit" disabled={!api.hasCapability("settings.write")}>Save settings locally</button>
    </form>
    <p className="device-local-note">Read capability: {String(api.hasCapability("settings.read"))} · write capability: {String(api.hasCapability("settings.write"))}. These are fixture capabilities, not a connected-device claim.</p>
    <button className="text-link clear-demo-data" type="button" onClick={() => { if (window.confirm("Clear local mock books, reading notes, settings, tasks, and queued transfers?")) { api.clearLocalData(); setNotice("Cleared local mock reader data."); } }}>Clear local demo data…</button>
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
    <small>{job.message} · {job.destination} · {job.sizeBytes.toLocaleString()} simulated bytes</small>
    <div className="mock-transfer-actions">{job.state === "Queued" && <button className="button button-secondary" type="button" onClick={() => api.startTransfer(job.id)}>Start</button>}{job.state === "Transferring" && <button className="button button-secondary" type="button" onClick={() => api.cancelTransfer(job.id)}>Cancel</button>}{(job.state === "Cancelled" || job.state === "Error") && <button className="button button-secondary" type="button" onClick={() => api.retryTransfer(job.id)}>Retry</button>}</div>
  </li>;
}
