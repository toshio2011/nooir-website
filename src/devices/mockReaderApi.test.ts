import { beforeEach, describe, expect, it } from "vitest";
import {
  deviceDateKeyFromInput,
  getDemoReaderApi,
  inputDateFromDeviceKey,
  MockReaderApi,
  MOCK_READER_STORAGE_KEY,
  resetDemoReaderApiForTest,
} from "./mockReaderApi";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem(key: string) { return entries.get(key) ?? null; },
    setItem(key: string, value: string) { entries.set(key, value); },
    removeItem(key: string) { entries.delete(key); },
    entries,
  };
}

describe("local mock reader API", () => {
  beforeEach(() => resetDemoReaderApiForTest());

  it("uses capability checks, paginated books and metadata overrides without rewriting reading state", () => {
    const api = new MockReaderApi();
    expect(api.hasCapability("book.metadata.override")).toBe(true);
    expect(api.listBooks({ page: 0, pageSize: 1 }).total).toBe(200);
    const original = api.getBook("/Books/Synthetic Sample.epub")!;
    api.updateBookMetadata(original.path, { title: "Edited title", synopsis: "A local test edit." });
    const updated = api.getBook(original.path)!;
    expect(updated).toMatchObject({ title: "Edited title", synopsis: "A local test edit.", currentPage: original.currentPage, progress: original.progress, sessions: original.sessions });
    expect(api.listBooks({ query: "edited title" }).books[0]?.path).toBe(original.path);
    const lastPage = api.listBooks({ page: 4, pageSize: 40 });
    expect(lastPage).toMatchObject({ total: 200, page: 4, pageSize: 40 });
    expect(lastPage.books).toHaveLength(40);
    expect(api.listBooks({ page: 99, pageSize: 40 }).books).toHaveLength(0);
  });

  it("keeps large synthetic libraries paginated and bulk edits bounded", () => {
    const api = new MockReaderApi(undefined, 16, 5000);
    const started = performance.now();
    expect(api.listBooks({ page: 0, pageSize: 100 }).total).toBe(5000);
    expect(api.listBooks({ page: 49, pageSize: 100 })).toMatchObject({ total: 5000, page: 49, pageSize: 100 });
    const filteredPage = api.listBooks({ page: 0, pageSize: 100, query: "Synthetic volume", sort: "author" });
    expect(filteredPage.books).toHaveLength(100);
    expect(filteredPage.total).toBe(4992);
    expect(performance.now() - started).toBeLessThan(2000);
    expect(api.listBooks({ query: "Synthetic volume 4992" }).books).toHaveLength(1);
    const firstHundred = api.listBooks({ page: 0, pageSize: 100 }).books.map((book) => book.path);
    const firstBook = api.getBook(firstHundred[0]!)!;
    expect(api.bulkUpdateBooks(firstHundred, { favorite: true, synopsis: "Batch-edited synthetic metadata." })).toBe(100);
    expect(api.getBook(firstHundred[0]!)).toMatchObject({ favorite: true, synopsis: "Batch-edited synthetic metadata.", currentPage: firstBook.currentPage });
    expect(() => api.bulkUpdateBooks([...firstHundred, "/Books/another book.epub"], { favorite: false })).toThrow("one and 100");
  });

  it("keeps device date keys timezone-free and validates leap days", () => {
    expect(deviceDateKeyFromInput("2024-02-29")).toBe(20240229);
    expect(inputDateFromDeviceKey(20241205)).toBe("2024-12-05");
    expect(inputDateFromDeviceKey(0)).toBe("");
    expect(() => deviceDateKeyFromInput("2023-02-29")).toThrow("valid calendar date");
  });

  it("matches audited Folio settings defaults and rejects unknown or protected settings", () => {
    const api = new MockReaderApi();
    expect(api.getSettings()).toMatchObject({ uiTheme: 4, fontFamily: 0, fontSize: 1, sleepScreen: 0, statusBarBattery: true, statusBarBookProgressPercentage: true, statusBarClock: 0, lineSpacing: 100, screenMargin: 5 });
    expect(api.updateSettings({ sleepScreen: 6, lineSpacing: 200, screenMargin: 40 })).toMatchObject({ sleepScreen: 6, lineSpacing: 200, screenMargin: 40 });
    expect(() => api.updateSettings({ sleepScreen: 8 })).toThrow("available reader setting");
    expect(() => api.updateSettings({ koPassword: "never-store-this" } as never)).toThrow("available reader setting");
    expect(api.getSettings()).not.toHaveProperty("koPassword");
  });

  it("updates reading state while retaining page position, counters and daily history", () => {
    const api = new MockReaderApi();
    const path = "/Books/Synthetic Sample.epub";
    const before = api.getBook(path)!;
    const daysBefore = api.listDays();
    const updated = api.updateReadingState(path, { status: "On Hold", progress: 72, startDate: 20261201, finishDate: 0 });
    expect(updated).toMatchObject({ currentPage: before.currentPage, totalPages: before.totalPages, sessions: before.sessions, readingSeconds: before.readingSeconds, pagesTurned: before.pagesTurned });
    expect(api.listDays()).toEqual(daysBefore);
    expect(api.updateReadingState(path, { status: "Finished", progress: 88 }).progress).toBe(100);
  });

  it("stores personal ratings and reviews locally and reloads only bounded metadata", () => {
    const storage = memoryStorage();
    const api = new MockReaderApi(storage);
    const path = "/Books/Synthetic Sample.epub";
    api.updatePersonalBookDetails(path, { rating: 5, favorite: false, tags: [" local ", "local"], collections: ["Personal"], review: "Only in this browser." });
    const saved = JSON.parse(storage.getItem(MOCK_READER_STORAGE_KEY) ?? "null");
    expect(JSON.stringify(saved)).not.toContain("bytes");
    const restored = new MockReaderApi(storage).getBook(path)!;
    expect(restored).toMatchObject({ rating: 5, favorite: false, tags: ["local"], collections: ["Personal"], review: "Only in this browser." });
  });

  it("persists metadata, explicit reading dates, bulk fields and local covers across a browser reload", () => {
    const storage = memoryStorage();
    const path = "/Books/Synthetic Sample.epub";
    const api = new MockReaderApi(storage);
    api.updateBookMetadata(path, { title: "Local shelf title", author: "Reader edit" });
    api.updateReadingState(path, { status: "On Hold", progress: 72, startDate: 20240229, finishDate: 20240301 });
    api.updatePersonalBookDetails(path, { rating: 5, favorite: false, tags: ["local"], collections: ["Shelf"], review: "Private note" });
    api.updateLocalBookCover(path, `data:image/jpeg;base64,${"A".repeat(40)}`);

    const restored = new MockReaderApi(storage).getBook(path)!;
    expect(restored).toMatchObject({
      title: "Local shelf title", author: "Reader edit", status: "On Hold", progress: 72,
      startDate: 20240229, finishDate: 20240301, rating: 5, favorite: false,
      tags: ["local"], collections: ["Shelf"], review: "Private note",
      coverDataUrl: `data:image/jpeg;base64,${"A".repeat(40)}`,
    });
  });

  it("discards a malformed local snapshot as a whole instead of exposing invalid dates or partial records", () => {
    const storage = memoryStorage();
    const source = new MockReaderApi(storage);
    source.updateBookMetadata("/Books/Synthetic Sample.epub", { title: "Known good" });
    const valid = JSON.parse(storage.getItem(MOCK_READER_STORAGE_KEY) ?? "null");
    const badCases = [
      { ...valid, books: valid.books.map((book: { path: string; startDate: number }) => book.path === "/Books/Synthetic Sample.epub" ? { ...book, startDate: 20260230 } : book) },
      { ...valid, books: valid.books.map((book: { path: string; progress: number }) => book.path === "/Books/Synthetic Sample.epub" ? { ...book, progress: 101 } : book) },
      { ...valid, days: [{ date: 20261205, seconds: -1, sessions: 1, pages: 1 }] },
      { ...valid, books: [...valid.books, valid.books[0]] },
    ];
    for (const malformed of badCases) {
      storage.setItem(MOCK_READER_STORAGE_KEY, JSON.stringify(malformed));
      const recovered = new MockReaderApi(storage);
      expect(recovered.hasInvalidLocalSnapshot()).toBe(true);
      expect(recovered.getBook("/Books/Synthetic Sample.epub")?.title).toBe("A Field Note");
      expect(recovered.listDays().every((day) => day.seconds >= 0)).toBe(true);
      expect(() => recovered.updateBookMetadata("/Books/Synthetic Sample.epub", { title: "Overwrite attempt" })).toThrow("paused to preserve it");
      expect(storage.getItem(MOCK_READER_STORAGE_KEY)).toBe(JSON.stringify(malformed));
      recovered.clearLocalData();
      expect(recovered.hasInvalidLocalSnapshot()).toBe(false);
      expect(recovered.getBook("/Books/Synthetic Sample.epub")?.title).toBe("A Field Note");
    }
  });

  it("rolls back metadata and reading-state edits when browser storage rejects the write", () => {
    const failingStorage = { getItem: () => null, setItem: () => { throw new Error("Quota exceeded"); }, removeItem: () => undefined };
    const api = new MockReaderApi(failingStorage);
    const path = "/Books/Synthetic Sample.epub";
    const before = api.getBook(path)!;
    expect(() => api.updateBookMetadata(path, { title: "Unsaved title" })).toThrow("could not save this mock reader data locally");
    expect(api.getBook(path)).toEqual(before);
    expect(() => api.updateReadingState(path, { status: "Finished", progress: 100, finishDate: 20261205 })).toThrow("could not save this mock reader data locally");
    expect(api.getBook(path)).toEqual(before);
    expect(() => api.updatePersonalBookDetails(path, { rating: 1, favorite: false })).toThrow("could not save this mock reader data locally");
    expect(api.getBook(path)).toEqual(before);
    expect(() => api.resetReadingProgress(path)).toThrow("could not save this mock reader data locally");
    expect(api.getBook(path)).toEqual(before);
  });

  it("rolls back journal, task and settings edits when local storage rejects a write", () => {
    const failingStorage = { getItem: () => null, setItem: () => { throw new Error("Quota exceeded"); }, removeItem: () => undefined };
    const api = new MockReaderApi(failingStorage);
    const beforeClips = api.clips();
    const note = beforeClips[0]!;
    const beforeTodos = api.todos();
    const firstTask = beforeTodos[0]!;
    const beforeSettings = api.getSettings();
    const failsToSave = (action: () => unknown) => expect(action).toThrow("could not save this mock reader data locally");

    failsToSave(() => api.addPersonalNote({ bookPath: note.bookPath, quote: "A new synthetic line", note: "local only", page: 1 }));
    expect(api.clips()).toEqual(beforeClips);
    failsToSave(() => api.updatePersonalNote(note.id, { quote: "Edited synthetic line", note: "edited locally" }));
    expect(api.clips()).toEqual(beforeClips);
    failsToSave(() => api.deletePersonalNote(note.id));
    expect(api.clips()).toEqual(beforeClips);

    failsToSave(() => api.addTodo("A new local task"));
    expect(api.todos()).toEqual(beforeTodos);
    failsToSave(() => api.updateTodo(firstTask.id, "Edited local task"));
    expect(api.todos()).toEqual(beforeTodos);
    failsToSave(() => api.toggleTodo(firstTask.id));
    expect(api.todos()).toEqual(beforeTodos);
    failsToSave(() => api.toggleTodoPriority(firstTask.id));
    expect(api.todos()).toEqual(beforeTodos);
    failsToSave(() => api.moveTodo(firstTask.id, 1));
    expect(api.todos()).toEqual(beforeTodos);
    failsToSave(() => api.deleteTodo(firstTask.id));
    expect(api.todos()).toEqual(beforeTodos);
    failsToSave(() => api.clearCompletedTodos());
    expect(api.todos()).toEqual(beforeTodos);

    failsToSave(() => api.updateSettings({ readerDarkMode: true }));
    expect(api.getSettings()).toEqual(beforeSettings);
  });

  it("does not claim local demo data was cleared when browser storage rejects removal", () => {
    const storage = memoryStorage();
    const writable = new MockReaderApi(storage);
    writable.updateBookMetadata("/Books/Synthetic Sample.epub", { title: "Persisted local title" });
    const blockedStorage = { ...storage, removeItem: () => { throw new Error("Storage is unavailable"); } };
    const api = new MockReaderApi(blockedStorage);
    const before = api.listBooks({ pageSize: 1 }).books[0]!;
    expect(() => api.clearLocalData()).toThrow("could not clear this mock reader data locally");
    expect(api.getBook(before.path)).toEqual(before);
    expect(JSON.parse(storage.getItem(MOCK_READER_STORAGE_KEY) ?? "null").books[0].title).toBe("Persisted local title");
  });

  it("stores bounded cover previews locally and caps them to twenty books", () => {
    const api = new MockReaderApi();
    const preview = `data:image/jpeg;base64,${"A".repeat(40)}`;
    const paths = api.listBooks({ pageSize: 40 }).books.map((book) => book.path);
    for (const path of paths.slice(0, 20)) api.updateLocalBookCover(path, preview);
    expect(api.getBook(paths[0]!)?.coverDataUrl).toBe(preview);
    expect(() => api.updateLocalBookCover(paths[20]!, preview)).toThrow("at most 20 local cover previews");
    expect(() => api.updateLocalBookCover(paths[0]!, `data:image/jpeg;base64,${"A".repeat(80_000)}`)).toThrow("smaller than 60 KiB");
    api.removeLocalBookCover(paths[0]!);
    expect(api.getBook(paths[0]!)?.coverDataUrl).toBeUndefined();
    api.updateLocalBookCover(paths[20]!, preview);
  });

  it("applies bulk edits atomically to a bounded selection and preserves reading details", () => {
    const api = new MockReaderApi();
    const paths = ["/Books/Synthetic Sample.epub", "/Books/Large sample collection/Synthetic book 00001.epub"];
    const before = paths.map((path) => api.getBook(path)!);
    expect(api.bulkUpdateBooks(paths, { status: "On Hold", favorite: true, tags: ["curated"] })).toBe(2);
    const after = paths.map((path) => api.getBook(path)!);
    expect(after.map((book) => book.status)).toEqual(["On Hold", "Finished"]);
    expect(after.map((book) => book.favorite)).toEqual([true, true]);
    expect(after[0]).toMatchObject({ currentPage: before[0]!.currentPage, startDate: before[0]!.startDate, finishDate: before[0]!.finishDate, sessions: before[0]!.sessions });
    expect(() => api.bulkUpdateBooks(paths, { tags: Array.from({ length: 21 }, (_, index) => `tag-${index}`) })).toThrow("at most 20 items");
    expect(api.getBook(paths[0]!)?.tags).toEqual(["curated"]);
    expect(() => api.bulkUpdateBooks(Array.from({ length: 101 }, (_, index) => `/missing/${index}`), { favorite: false })).toThrow("one and 100");
    const failingStorage = { getItem: () => null, setItem: () => { throw new Error("Storage full"); }, removeItem: () => undefined };
    const storageApi = new MockReaderApi(failingStorage);
    expect(() => storageApi.bulkUpdateBooks([paths[0]!], { favorite: false })).toThrow("could not save this mock reader data locally");
    expect(storageApi.getBook(paths[0]!)?.favorite).toBe(true);
  });

  it("bulk sets and clears validated reading dates without changing positions or journal totals", () => {
    const api = new MockReaderApi();
    const path = "/Books/Synthetic Sample.epub";
    const book = api.getBook(path)!;
    const days = api.listDays();
    expect(api.bulkUpdateBooks([path], { startDate: 20261130, finishDate: 20261205 })).toBe(1);
    expect(api.getBook(path)).toMatchObject({ startDate: 20261130, finishDate: 20261205, currentPage: book.currentPage, sessions: book.sessions, pagesTurned: book.pagesTurned });
    expect(api.listDays()).toEqual(days);
    expect(() => api.bulkUpdateBooks([path], { startDate: 20260230 })).toThrow("Start date is invalid");
    expect(api.getBook(path)).toMatchObject({ startDate: 20261130, finishDate: 20261205 });
    expect(api.bulkUpdateBooks([path], { startDate: 0, finishDate: 0 })).toBe(1);
    expect(api.getBook(path)).toMatchObject({ startDate: 0, finishDate: 0, currentPage: book.currentPage, sessions: book.sessions });
  });

  it("bulk edits reader title, synopsis and review with explicit clear semantics", () => {
    const api = new MockReaderApi();
    const paths = ["/Books/Synthetic Sample.epub", "/Books/Large sample collection/Synthetic book 00001.epub"];
    const before = paths.map((path) => api.getBook(path)!);
    expect(api.bulkUpdateBooks(paths, { title: "Shared title", synopsis: "Shared synopsis", review: "Shared review" })).toBe(2);
    for (let index = 0; index < paths.length; index++) {
      expect(api.getBook(paths[index]!)).toMatchObject({ title: "Shared title", synopsis: "Shared synopsis", review: "Shared review", currentPage: before[index]!.currentPage });
    }
    expect(api.bulkUpdateBooks(paths, { synopsis: "", review: "" })).toBe(2);
    expect(api.getBook(paths[0]!)).toMatchObject({ title: "Shared title", synopsis: "", review: "", currentPage: before[0]!.currentPage });
  });

  it("resets one book only after explicit UI confirmation and leaves aggregate history intact", () => {
    const api = new MockReaderApi();
    const path = "/Books/Synthetic Sample.epub";
    const daysBefore = api.listDays();
    const reset = api.resetReadingProgress(path);
    expect(reset).toMatchObject({ status: "New", progress: 0, startDate: 0, finishDate: 0, currentPage: 0, sessions: 0, readingSeconds: 0 });
    expect(api.listDays()).toEqual(daysBefore);
  });

  it("returns daily, weekly, monthly and yearly summaries and a fixed date calendar", () => {
    const api = new MockReaderApi();
    expect(api.stats("daily").seconds).toBe(900);
    expect(api.stats("weekly").seconds).toBe(7200);
    expect(api.stats("monthly").sessions).toBe(5);
    expect(api.stats("yearly").activeDays).toBe(5);
    expect(api.calendar().at(-1)).toMatchObject({ date: 20261205, seconds: 900, intensity: 1 });
  });

  it("keeps notes and To-Do controls local and validates settings against the device menu", () => {
    const api = new MockReaderApi();
    const clip = api.addPersonalNote({ bookPath: "/Books/Synthetic Sample.epub", quote: "Generated note", note: "Personal note", page: 12 });
    expect(api.clips()).toContainEqual(clip);
    expect(api.updatePersonalNote(clip.id, { quote: "Edited highlight", note: "Edited note" })).toMatchObject({ quote: "Edited highlight", note: "Edited note", page: 12 });
    const task = api.addTodo("Test a guide");
    api.toggleTodoPriority(task.id);
    expect(api.todos().find((item) => item.id === task.id)?.priority).toBe(1);
    api.updateTodo(task.id, "Review the guide");
    api.moveTodo(task.id, -1);
    api.moveTodo(task.id, -1);
    expect(api.todos()[0]).toMatchObject({ id: task.id, title: "Review the guide" });
    api.toggleTodo(task.id);
    expect(api.todos().find((item) => item.id === task.id)?.done).toBe(true);
    expect(api.clearCompletedTodos()).toBe(2);
    expect(api.todos().some((item) => item.id === task.id)).toBe(false);
    api.deletePersonalNote(clip.id);
    expect(api.clips().some((item) => item.id === clip.id)).toBe(false);
    expect(api.updateSettings({ fontSize: 3, uiTheme: 4 })).toMatchObject({ fontSize: 3, uiTheme: 4 });
    expect(() => api.updateSettings({ fontSize: 8 })).toThrow("available reader setting");
  });

  it("models queued transfer progress, cancellation, retry and filename collisions without transmitting bytes", async () => {
    const api = new MockReaderApi(undefined, 8);
    const payload = new Blob([new Uint8Array(4096).fill(0x5a)]);
    const job = await api.enqueueTransfer("Synthetic conversion.xtch", 4096, "/Downloads", payload);
    expect(job.integrity?.chunkHashes).toHaveLength(1);
    api.startTransfer(job.id);
    api.advanceTransfer(job.id, 0.25);
    expect(api.transfers()[0]).toMatchObject({ state: "Transferring", progress: 0.25, attempts: 1 });
    api.cancelTransfer(job.id);
    expect(api.transfers()[0]?.state).toBe("Cancelled");
    api.retryTransfer(job.id);
    api.startTransfer(job.id);
    api.advanceTransfer(job.id, 1);
    expect(api.transfers()[0]).toMatchObject({ state: "Complete", attempts: 2, progress: 1 });
    expect(api.files.get("/Downloads/Synthetic conversion.xtch")).toMatchObject({ directory: false, sizeBytes: 4096 });

    const collision = await api.enqueueTransfer("Synthetic Sample.epub", 1, "/Books");
    api.startTransfer(collision.id);
    expect(api.advanceTransfer(collision.id, 1).state).toBe("Error");
    expect(api.transfers().find((item) => item.id === collision.id)?.message).toContain("already exists");
  });

  it("marks an active transfer interrupted when its view is closed and permits a metadata-only retry", async () => {
    const api = new MockReaderApi(undefined, 8);
    const job = await api.enqueueTransfer("Interrupted sample.xtch", 2048, "/Downloads");
    api.startTransfer(job.id);
    expect(api.interruptTransfer(job.id)).toMatchObject({ state: "Interrupted", progress: 0 });
    expect(api.retryTransfer(job.id)).toMatchObject({ state: "Queued", progress: 0 });
    expect(api.files.get("/Downloads/Interrupted sample.xtch")).toBeUndefined();
  });

  it("verifies converted output before the metadata-only simulation queue accepts it", async () => {
    const api = new MockReaderApi(undefined, 8);
    const payload = new Blob(["synthetic XTC output"]);
    const progress: number[] = [];
    const job = await api.enqueueTransfer("verified.xtch", payload.size, "/Downloads", payload, {
      onIntegrityProgress: (complete) => progress.push(complete),
    });
    expect(job).toMatchObject({ state: "Queued", sizeBytes: payload.size, integrity: { algorithm: "SHA-256", scope: "each-local-payload-chunk" } });
    expect(progress).toEqual([payload.size]);
    expect(job.message).toContain("metadata-only simulation");
    await expect(api.enqueueTransfer("wrong-size.xtch", payload.size + 1, "/Downloads", payload)).rejects.toThrow(/size changed/);
    await expect(api.enqueueTransfer("empty.xtch", 0, "/Downloads", new Blob())).rejects.toThrow(/empty conversion output/);
    const controller = new AbortController(); controller.abort();
    await expect(api.enqueueTransfer("cancelled.xtch", payload.size, "/Downloads", payload, { signal: controller.signal }))
      .rejects.toThrow(/verification canceled/);
  });

  it("shares one local demo API across the website without making a network connection", async () => {
    const api = getDemoReaderApi();
    expect(await api.connect()).toMatchObject({ simulated: true, hardware: "XTEINK X4 · demo fixture" });
    expect(getDemoReaderApi()).toBe(api);
  });
});
