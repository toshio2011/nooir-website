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

  it("keeps device date keys timezone-free and validates leap days", () => {
    expect(deviceDateKeyFromInput("2024-02-29")).toBe(20240229);
    expect(inputDateFromDeviceKey(20241205)).toBe("2024-12-05");
    expect(inputDateFromDeviceKey(0)).toBe("");
    expect(() => deviceDateKeyFromInput("2023-02-29")).toThrow("valid calendar date");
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
    const task = api.addTodo("Test a guide");
    api.toggleTodo(task.id);
    expect(api.todos().find((item) => item.id === task.id)?.done).toBe(true);
    expect(api.updateSettings({ fontSize: 3, uiTheme: 4 })).toMatchObject({ fontSize: 3, uiTheme: 4 });
    expect(() => api.updateSettings({ fontSize: 8 })).toThrow("available reader setting");
  });

  it("models queued transfer progress, cancellation, retry and filename collisions without transmitting bytes", () => {
    const api = new MockReaderApi(undefined, 8);
    const job = api.enqueueTransfer("Synthetic conversion.xtch", 4096, "/Downloads");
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

    const collision = api.enqueueTransfer("Synthetic Sample.epub", 1, "/Books");
    api.startTransfer(collision.id);
    expect(api.advanceTransfer(collision.id, 1).state).toBe("Error");
    expect(api.transfers().find((item) => item.id === collision.id)?.message).toContain("already exists");
  });

  it("marks an active transfer interrupted when its view is closed and permits a metadata-only retry", () => {
    const api = new MockReaderApi(undefined, 8);
    const job = api.enqueueTransfer("Interrupted sample.xtch", 2048, "/Downloads");
    api.startTransfer(job.id);
    expect(api.interruptTransfer(job.id)).toMatchObject({ state: "Interrupted", progress: 0 });
    expect(api.retryTransfer(job.id)).toMatchObject({ state: "Queued", progress: 0 });
    expect(api.files.get("/Downloads/Interrupted sample.xtch")).toBeUndefined();
  });

  it("shares one local demo API across the website without making a network connection", async () => {
    const api = getDemoReaderApi();
    expect(await api.connect()).toMatchObject({ simulated: true, hardware: "XTEINK X4 · demo fixture" });
    expect(getDemoReaderApi()).toBe(api);
  });
});
