import {
  firmwareProfiles,
  type DeviceCapability,
  type DeviceSnapshot,
  type FirmwareProfileId,
} from "./deviceConnection";
import { MockFileSystem } from "./mockFileSystem";
import { calculateTransferIntegrity, type TransferIntegrity } from "./transferIntegrity";

export type ReadingStatus = "New" | "Reading" | "On Hold" | "Finished";
export type DeviceDateKey = number;
export type BookSort = "title" | "author" | "progress" | "rating";
export type StatsPeriod = "daily" | "weekly" | "monthly" | "yearly";

export type MockBook = {
  path: string;
  title: string;
  author: string;
  synopsis: string;
  status: ReadingStatus;
  progress: number;
  startDate: DeviceDateKey;
  finishDate: DeviceDateKey;
  rating: number | null;
  favorite: boolean;
  tags: string[];
  collections: string[];
  review: string;
  currentPage: number;
  totalPages: number;
  readingSeconds: number;
  sessions: number;
  pagesTurned: number;
  lastOpenedDate: DeviceDateKey;
  coverTone: number;
  coverDataUrl?: string;
};

export type BookMetadataPatch = Partial<Pick<MockBook, "title" | "author" | "synopsis">>;
export type ReadingStatePatch = Partial<Pick<MockBook, "status" | "progress" | "startDate" | "finishDate">>;
export type PersonalBookPatch = Partial<Pick<MockBook, "rating" | "favorite" | "tags" | "collections" | "review">>;
export type BulkBookPatch = BookMetadataPatch & ReadingStatePatch & PersonalBookPatch;

export type ReadingDay = { date: DeviceDateKey; seconds: number; sessions: number; pages: number };
export type ReadingClip = { id: string; bookPath: string; quote: string; note: string; date: DeviceDateKey; page: number };
export type MockTodo = { id: string; title: string; done: boolean; priority: number };

export type MockReaderSettings = {
  uiTheme: number;
  fontFamily: number;
  fontSize: number;
  sleepScreen: number;
  statusBarBattery: boolean;
  statusBarBookProgressPercentage: boolean;
  statusBarClock: number;
  statusBarProgressBar: number;
  statusBarTitle: number;
  readerDarkMode: boolean;
  hyphenationEnabled: boolean;
  embeddedStyle: boolean;
  lineSpacing: number;
  screenMargin: number;
  paragraphAlignment: number;
};

export type TransferState = "Queued" | "Transferring" | "Complete" | "Cancelled" | "Interrupted" | "Error";
export type MockTransfer = {
  id: string;
  name: string;
  sizeBytes: number;
  destination: string;
  state: TransferState;
  progress: number;
  attempts: number;
  message: string;
  integrity: TransferIntegrity | null;
};

export type BookPage = { books: readonly MockBook[]; total: number; page: number; pageSize: number };
export type StatsSummary = {
  period: StatsPeriod;
  date: DeviceDateKey;
  seconds: number;
  sessions: number;
  pages: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  booksStarted: number;
  booksFinished: number;
  days: readonly ReadingDay[];
};

export const MOCK_READER_STORAGE_KEY = "nooir-reader-companion-demo-v2";
export const MOCK_READER_TODAY = 20261205;
export const MAX_BOOK_PAGE_SIZE = 100;
export const MOCK_BOOKSHELF_PAGE_SIZE = 40;
const MAX_MOCK_BOOKS = 5000;
export const MAX_LOCAL_COVERS = 20;
export const MAX_LOCAL_COVER_DATA_URL_LENGTH = 80_000;
const MAX_LOCAL_COVER_STORAGE_LENGTH = 1_400_000;
const datePattern = /^(\d{4})(\d{2})(\d{2})$/;
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type PersistedDemoState = {
  version: 3;
  books: MockBook[];
  days: ReadingDay[];
  clips: ReadingClip[];
  todos: MockTodo[];
  settings: MockReaderSettings;
};

const defaultBooks: MockBook[] = [
  {
    path: "/Books/Synthetic Sample.epub", title: "A Field Note", author: "M. Hart",
    synopsis: "A generated sample book for exercising the reader companion. It contains no copied text.",
    status: "Reading", progress: 68, startDate: 20261202, finishDate: 0,
    rating: 4, favorite: true, tags: ["sample", "essay"], collections: ["Field Notes"],
    review: "A synthetic review used for interface testing.", currentPage: 48, totalPages: 72,
    readingSeconds: 4200, sessions: 3, pagesTurned: 48, lastOpenedDate: 20261205, coverTone: 1,
  },
  {
    path: "/Books/Large sample collection/Synthetic book 00001.epub", title: "The Quiet Orchard", author: "A. Rowan",
    synopsis: "Generated fixture metadata for status and date editing.", status: "Finished", progress: 100,
    startDate: 20261129, finishDate: 20261201, rating: 5, favorite: false,
    tags: ["fiction"], collections: ["Seasonal"], review: "Finished in the mock reader.",
    currentPage: 120, totalPages: 120, readingSeconds: 7200, sessions: 5, pagesTurned: 120, lastOpenedDate: 20261201, coverTone: 2,
  },
  {
    path: "/Books/Large sample collection/Synthetic book 00002.epub", title: "Lines on the Shore", author: "J. Vale",
    synopsis: "A second generated entry.", status: "On Hold", progress: 31, startDate: 20261203, finishDate: 0,
    rating: null, favorite: true, tags: ["travel"], collections: ["Field Notes"], review: "",
    currentPage: 22, totalPages: 70, readingSeconds: 1100, sessions: 1, pagesTurned: 22, lastOpenedDate: 20261204, coverTone: 3,
  },
  ...Array.from({ length: 5 }, (_, index): MockBook => ({
    path: `/Books/Large sample collection/Synthetic book ${String(index + 3).padStart(5, "0")}.epub`,
    title: ["Paper Constellations", "A Small Weather", "River Index", "Northbound Rooms", "Garden Arithmetic"][index]!,
    author: ["N. Wren", "S. Bell", "T. Moss", "P. North", "R. Cline"][index]!, synopsis: "Generated demo metadata.",
    status: index === 0 ? "New" : "Reading", progress: index === 0 ? 0 : 12 + index * 8,
    startDate: index === 0 ? 0 : 20261204, finishDate: 0, rating: null, favorite: false,
    tags: [], collections: [], review: "", currentPage: index === 0 ? 0 : 4 + index, totalPages: 48 + index * 8,
    readingSeconds: index === 0 ? 0 : 600 * index, sessions: index === 0 ? 0 : index,
    pagesTurned: index === 0 ? 0 : 4 + index, lastOpenedDate: index === 0 ? 0 : 20261204, coverTone: (index % 4) + 1,
  })),
  ...Array.from({ length: 192 }, (_, index): MockBook => {
    const sequence = index + 1;
    const status = (sequence % 9 === 0 ? "Finished" : sequence % 7 === 0 ? "On Hold" : sequence % 4 === 0 ? "New" : "Reading") as ReadingStatus;
    const progress = status === "Finished" ? 100 : status === "New" ? 0 : sequence % 88;
    const path = `/Books/Generated shelf/Synthetic volume ${String(sequence).padStart(4, "0")}.epub`;
    return {
      path, title: `Synthetic volume ${String(sequence).padStart(4, "0")}`, author: `Sample author ${String(sequence % 37 + 1).padStart(2, "0")}`,
      synopsis: "Generated metadata only. No book text or cover is included.", status, progress,
      startDate: status === "New" ? 0 : 20261201 + sequence % 4, finishDate: status === "Finished" ? 20261201 + sequence % 4 : 0,
      rating: sequence % 5 === 0 ? sequence % 5 + 1 : null, favorite: sequence % 13 === 0,
      tags: ["synthetic"], collections: ["Generated Shelf"], review: "",
      currentPage: progress === 0 ? 0 : Math.floor(progress * 1.2), totalPages: 120,
      readingSeconds: sequence % 6 === 0 ? sequence * 60 : 0, sessions: sequence % 6 === 0 ? 1 : 0,
      pagesTurned: progress === 0 ? 0 : Math.floor(progress * 1.2), lastOpenedDate: status === "New" ? 0 : 20261205,
      coverTone: (sequence % 4) + 1,
    };
  }),
];

const defaultDays: ReadingDay[] = [
  { date: 20261130, seconds: 900, sessions: 1, pages: 7 },
  { date: 20261201, seconds: 1800, sessions: 1, pages: 15 },
  { date: 20261202, seconds: 2400, sessions: 2, pages: 20 },
  { date: 20261204, seconds: 1200, sessions: 1, pages: 10 },
  { date: 20261205, seconds: 900, sessions: 1, pages: 8 },
];

const defaultClips: ReadingClip[] = [
  { id: "clip-001", bookPath: defaultBooks[0]!.path, quote: "The afternoon stayed open like a page.", note: "Generated highlight for testing.", date: 20261204, page: 31 },
  { id: "clip-002", bookPath: defaultBooks[1]!.path, quote: "A place is also a way of remembering.", note: "", date: 20261201, page: 88 },
];

const defaultTodos: MockTodo[] = [
  { id: "todo-001", title: "Read the next chapter", done: false, priority: 1 },
  { id: "todo-002", title: "Review saved highlights", done: true, priority: 0 },
];

const defaultSettings: MockReaderSettings = {
  uiTheme: 4, fontFamily: 0, fontSize: 1, sleepScreen: 0,
  statusBarBattery: true, statusBarBookProgressPercentage: true, statusBarClock: 0,
  statusBarProgressBar: 2, statusBarTitle: 1,
  readerDarkMode: false, hyphenationEnabled: false, embeddedStyle: true,
  lineSpacing: 100, screenMargin: 5, paragraphAlignment: 0,
};

const settingKeys = Object.keys(defaultSettings) as (keyof MockReaderSettings)[];
function isValidSettingValue(key: keyof MockReaderSettings, value: unknown): boolean {
  if (["statusBarBattery", "statusBarBookProgressPercentage", "readerDarkMode", "hyphenationEnabled", "embeddedStyle"].includes(key)) return typeof value === "boolean";
  if (typeof value !== "number" || !Number.isInteger(value)) return false;
  switch (key) {
    case "uiTheme": return value >= 0 && value <= 5;
    case "fontFamily": return value >= 0 && value <= 1;
    case "fontSize": return value >= 0 && value <= 3;
    case "sleepScreen": return value >= 0 && value <= 6;
    case "statusBarClock": case "statusBarProgressBar": case "statusBarTitle": return value >= 0 && value <= 2;
    case "lineSpacing": return value >= 70 && value <= 200;
    case "screenMargin": return value >= 5 && value <= 40 && value % 5 === 0;
    case "paragraphAlignment": return value >= 0 && value <= 4;
    default: return false;
  }
}

function copy<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }

function makeSyntheticVolume(sequence: number): MockBook {
  const status = (sequence % 9 === 0 ? "Finished" : sequence % 7 === 0 ? "On Hold" : sequence % 4 === 0 ? "New" : "Reading") as ReadingStatus;
  const progress = status === "Finished" ? 100 : status === "New" ? 0 : sequence % 88;
  return {
    path: `/Books/Generated shelf/Synthetic volume ${String(sequence).padStart(4, "0")}.epub`,
    title: `Synthetic volume ${String(sequence).padStart(4, "0")}`,
    author: `Sample author ${String(sequence % 37 + 1).padStart(2, "0")}`,
    synopsis: "Generated metadata only. No book text or cover is included.", status, progress,
    startDate: status === "New" ? 0 : 20261201 + sequence % 4,
    finishDate: status === "Finished" ? 20261201 + sequence % 4 : 0,
    rating: sequence % 5 === 0 ? sequence % 5 + 1 : null, favorite: sequence % 13 === 0,
    tags: ["synthetic"], collections: ["Generated Shelf"], review: "",
    currentPage: progress === 0 ? 0 : Math.floor(progress * 1.2), totalPages: 120,
    readingSeconds: sequence % 6 === 0 ? sequence * 60 : 0, sessions: sequence % 6 === 0 ? 1 : 0,
    pagesTurned: progress === 0 ? 0 : Math.floor(progress * 1.2), lastOpenedDate: status === "New" ? 0 : 20261205,
    coverTone: (sequence % 4) + 1,
  };
}

function seedState(bookCount = defaultBooks.length): PersistedDemoState {
  const books = bookCount <= defaultBooks.length
    ? copy(defaultBooks.slice(0, bookCount))
    : [...copy(defaultBooks), ...Array.from({ length: bookCount - defaultBooks.length }, (_, index) => makeSyntheticVolume(index + 193))];
  return { version: 3, books, days: copy(defaultDays), clips: copy(defaultClips), todos: copy(defaultTodos), settings: { ...defaultSettings } };
}

function validDateKey(value: number): boolean {
  if (!Number.isInteger(value) || value < 10101 || value > 99991231) return false;
  const match = String(value).padStart(8, "0").match(datePattern);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day);
}

function isBoundedText(value: unknown, maximum: number, allowEmpty = true): value is string {
  return typeof value === "string" && value.length <= maximum && (allowEmpty || value.trim().length > 0);
}

function isDateOrUnset(value: unknown): value is number {
  return value === 0 || (typeof value === "number" && validDateKey(value));
}

function isStringList(value: unknown, maxItems: number, maxLength: number): value is string[] {
  return Array.isArray(value) && value.length <= maxItems && value.every((item) => isBoundedText(item, maxLength, false));
}

/** Reject corrupt or stale local state before any UI consumes it. Never partly apply a damaged snapshot. */
function isPersistedDemoState(value: unknown): value is PersistedDemoState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<PersistedDemoState>;
  if (![2, 3].includes(state.version as number) || !Array.isArray(state.books) || state.books.length > MAX_MOCK_BOOKS ||
      !Array.isArray(state.days) || state.days.length > 730 || !Array.isArray(state.clips) || state.clips.length > 500 ||
      !Array.isArray(state.todos) || state.todos.length > 100 || !state.settings || typeof state.settings !== "object") return false;
  const paths = new Set<string>();
  for (const item of state.books) {
    if (!item || typeof item !== "object") return false;
    const book = item as MockBook;
    if (!isBoundedText(book.path, 1024, false) || !book.path.startsWith("/") || paths.has(book.path) ||
        !isBoundedText(book.title, 160, false) || !isBoundedText(book.author, 120) || !isBoundedText(book.synopsis, 2000) ||
        !["New", "Reading", "On Hold", "Finished"].includes(book.status) || !Number.isInteger(book.progress) || book.progress < 0 || book.progress > 100 ||
        !isDateOrUnset(book.startDate) || !isDateOrUnset(book.finishDate) || !isDateOrUnset(book.lastOpenedDate) ||
        !(book.rating === null || (Number.isInteger(book.rating) && book.rating >= 1 && book.rating <= 5)) || typeof book.favorite !== "boolean" ||
        !isStringList(book.tags, 20, 32) || !isStringList(book.collections, 20, 48) || !isBoundedText(book.review, 2000) ||
        !Number.isSafeInteger(book.currentPage) || book.currentPage < 0 || !Number.isSafeInteger(book.totalPages) || book.totalPages < 0 ||
        book.currentPage > book.totalPages || !Number.isSafeInteger(book.readingSeconds) || book.readingSeconds < 0 ||
        !Number.isSafeInteger(book.sessions) || book.sessions < 0 || !Number.isSafeInteger(book.pagesTurned) || book.pagesTurned < 0 ||
        !Number.isInteger(book.coverTone) || book.coverTone < 1 || book.coverTone > 4 ||
        (book.coverDataUrl !== undefined && (!isBoundedText(book.coverDataUrl, MAX_LOCAL_COVER_DATA_URL_LENGTH, false) || !/^data:image\/(?:jpeg|png);base64,/.test(book.coverDataUrl)))) return false;
    paths.add(book.path);
  }
  const dayKeys = new Set<number>();
  for (const item of state.days) {
    if (!item || !isDateOrUnset(item.date) || item.date === 0 || dayKeys.has(item.date) ||
        !Number.isSafeInteger(item.seconds) || item.seconds < 0 || !Number.isSafeInteger(item.sessions) || item.sessions < 0 ||
        !Number.isSafeInteger(item.pages) || item.pages < 0) return false;
    dayKeys.add(item.date);
  }
  const clipIds = new Set<string>();
  for (const item of state.clips) {
    if (!item || !isBoundedText(item.id, 100, false) || clipIds.has(item.id) || !isBoundedText(item.bookPath, 1024, false) ||
        !isBoundedText(item.quote, 4000, false) || !isBoundedText(item.note, 2000) || !isDateOrUnset(item.date) || item.date === 0 ||
        !Number.isSafeInteger(item.page) || item.page < 0) return false;
    clipIds.add(item.id);
  }
  const todoIds = new Set<string>();
  for (const item of state.todos) {
    if (!item || !isBoundedText(item.id, 100, false) || todoIds.has(item.id) || !isBoundedText(item.title, 200, false) ||
        typeof item.done !== "boolean" || !Number.isInteger(item.priority) || item.priority < 0 || item.priority > 100) return false;
    todoIds.add(item.id);
  }
  return true;
}

export function deviceDateKeyFromInput(value: string): DeviceDateKey {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Choose a valid calendar date.");
  const key = Number(value.replaceAll("-", ""));
  if (!validDateKey(key)) throw new Error("Choose a valid calendar date.");
  return key;
}

export function inputDateFromDeviceKey(key: DeviceDateKey): string {
  if (key === 0) return "";
  if (!validDateKey(key)) return "";
  const value = String(key).padStart(8, "0");
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

function dateOrdinal(key: DeviceDateKey): number {
  if (!validDateKey(key)) return -1;
  const value = String(key).padStart(8, "0");
  return Date.UTC(Number(value.slice(0, 4)), Number(value.slice(4, 6)) - 1, Number(value.slice(6, 8))) / 86_400_000;
}

function statusRank(status: ReadingStatus): number { return ["New", "Reading", "On Hold", "Finished"].indexOf(status); }

export class MockReaderApi {
  readonly id = "mock-reader-api";
  readonly profileId: FirmwareProfileId = "folio-nooir";
  readonly capabilities: readonly DeviceCapability[] = firmwareProfiles.find((profile) => profile.id === this.profileId)!.capabilities;
  readonly files: MockFileSystem;
  private state: PersistedDemoState;
  private invalidLocalSnapshot = false;
  private readonly storage?: StorageLike;
  private readonly listeners = new Set<() => void>();
  private revision = 0;
  private transferJobs: MockTransfer[] = [];
  private activeTransferId: string | null = null;
  private readonly syntheticLibraryCount: number;

  constructor(storage?: StorageLike, syntheticBookCount = 5000, syntheticLibraryCount = 200) {
    if (!Number.isInteger(syntheticLibraryCount) || syntheticLibraryCount < 1 || syntheticLibraryCount > MAX_MOCK_BOOKS) throw new Error(`The synthetic library is limited to ${MAX_MOCK_BOOKS} books.`);
    this.syntheticLibraryCount = syntheticLibraryCount;
    this.storage = storage;
    this.files = new MockFileSystem(syntheticBookCount);
    this.state = this.loadState();
  }

  hasCapability(capability: DeviceCapability): boolean { return this.capabilities.includes(capability); }
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  getRevision = (): number => this.revision;
  hasInvalidLocalSnapshot = (): boolean => this.invalidLocalSnapshot;

  async connect(): Promise<DeviceSnapshot> {
    const profile = firmwareProfiles.find((item) => item.id === this.profileId)!;
    return {
      simulated: true, label: "Synthetic Folio Nooir X4 reader", firmwareVersion: "1.6.x · synthetic",
      hardware: "XTEINK X4 · demo fixture", network: "Demo network · no device connection", rssiDbm: -48,
      batteryPercent: 73, storageTotalBytes: 8 * 1024 ** 3, storageFreeBytes: 5 * 1024 ** 3,
      capabilities: profile.capabilities,
    };
  }

  async listFiles(path: string) { return this.files.list(path).entries; }

  listBooks(options: { page?: number; pageSize?: number; query?: string; status?: ReadingStatus | "all"; collection?: string; favoriteOnly?: boolean; tag?: string; sort?: BookSort } = {}): BookPage {
    this.require("library.recent.read");
    const pageSize = Math.max(1, Math.min(MAX_BOOK_PAGE_SIZE, Math.floor(options.pageSize ?? 50)));
    const page = Math.max(0, Math.floor(options.page ?? 0));
    const query = options.query?.trim().toLocaleLowerCase() ?? "";
    const books = this.state.books.filter((book) => {
      if (options.status && options.status !== "all" && book.status !== options.status) return false;
      if (options.collection && options.collection !== "all" && !book.collections.includes(options.collection)) return false;
      if (options.favoriteOnly && !book.favorite) return false;
      if (options.tag && !book.tags.includes(options.tag)) return false;
      return !query || `${book.title} ${book.author} ${book.synopsis} ${book.tags.join(" ")} ${book.collections.join(" ")}`.toLocaleLowerCase().includes(query);
    }).sort((left, right) => {
      const order = options.sort ?? "title";
      let compared = order === "progress" ? left.progress - right.progress
        : order === "rating" ? (left.rating ?? 0) - (right.rating ?? 0)
          : order === "author" ? left.author.localeCompare(right.author)
            : left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
      if (compared === 0) compared = left.path.localeCompare(right.path);
      return compared;
    });
    return { books: copy(books.slice(page * pageSize, (page + 1) * pageSize)), total: books.length, page, pageSize };
  }

  getBook(path: string): MockBook | undefined {
    this.require("library.recent.read");
    const book = this.state.books.find((item) => item.path === path);
    return book ? copy(book) : undefined;
  }

  updateBookMetadata(path: string, patch: BookMetadataPatch): MockBook {
    this.require("book.metadata.override");
    const book = this.requireBook(path);
    const updated = copy(book);
    if (patch.title !== undefined) updated.title = this.text(patch.title, 160, "Title");
    if (patch.author !== undefined) updated.author = this.text(patch.author, 120, "Author", true);
    if (patch.synopsis !== undefined) updated.synopsis = this.text(patch.synopsis, 2000, "Synopsis", true);
    this.commitBook(book, updated);
    return copy(updated);
  }

  updateReadingState(path: string, patch: ReadingStatePatch): MockBook {
    this.require("reading.state.update");
    const book = this.requireBook(path);
    if (patch.progress !== undefined && (!Number.isInteger(patch.progress) || patch.progress < 0 || patch.progress > 100)) throw new Error("Progress must be from 0 to 100.");
    if (patch.startDate !== undefined && patch.startDate !== 0 && !validDateKey(patch.startDate)) throw new Error("Start date is invalid.");
    if (patch.finishDate !== undefined && patch.finishDate !== 0 && !validDateKey(patch.finishDate)) throw new Error("Finish date is invalid.");
    if (patch.status !== undefined && !["New", "Reading", "On Hold", "Finished"].includes(patch.status)) throw new Error("Choose a supported reading status.");
    const updated = { ...book, ...patch };
    if (updated.progress >= 100 || updated.status === "Finished") { updated.progress = 100; updated.status = "Finished"; }
    this.commitBook(book, updated);
    return copy(updated);
  }

  updatePersonalBookDetails(path: string, patch: PersonalBookPatch): MockBook {
    const book = this.requireBook(path);
    if (patch.rating !== undefined && patch.rating !== null && (!Number.isInteger(patch.rating) || patch.rating < 1 || patch.rating > 5)) throw new Error("Rating must be between one and five stars.");
    const updated = copy(book);
    if (patch.favorite !== undefined) updated.favorite = Boolean(patch.favorite);
    if (patch.rating !== undefined) updated.rating = patch.rating;
    if (patch.tags !== undefined) updated.tags = this.listText(patch.tags, 20, 40, "Tags");
    if (patch.collections !== undefined) updated.collections = this.listText(patch.collections, 20, 80, "Collections");
    if (patch.review !== undefined) updated.review = this.text(patch.review, 2000, "Review", true);
    this.commitBook(book, updated);
    return copy(updated);
  }

  updateLocalBookCover(path: string, dataUrl: string): void {
    this.require("library.recent.read");
    const book = this.requireBook(path);
    if (typeof dataUrl !== "string" || dataUrl.length > MAX_LOCAL_COVER_DATA_URL_LENGTH || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl)) {
      throw new Error("Use a browser-generated JPEG cover preview smaller than 60 KiB.");
    }
    const covers = this.state.books.reduce((count, item) => count + Number(Boolean(item.coverDataUrl)), 0);
    if (!book.coverDataUrl && covers >= MAX_LOCAL_COVERS) throw new Error(`This browser stores at most ${MAX_LOCAL_COVERS} local cover previews.`);
    const storedChars = this.state.books.reduce((count, item) => count + (item.coverDataUrl?.length ?? 0), 0);
    if (storedChars - (book.coverDataUrl?.length ?? 0) + dataUrl.length > MAX_LOCAL_COVER_STORAGE_LENGTH) throw new Error("Local cover previews reached the browser storage budget. Remove an existing cover before adding another.");
    this.commitBook(book, { ...book, coverDataUrl: dataUrl });
  }

  removeLocalBookCover(path: string): void {
    this.require("library.recent.read");
    const book = this.requireBook(path);
    if (!book.coverDataUrl) throw new Error("That book has no local cover preview.");
    const updated = { ...book };
    delete updated.coverDataUrl;
    this.commitBook(book, updated);
  }

  bulkUpdateBooks(paths: readonly string[], patch: BulkBookPatch): number {
    this.require("book.metadata.override");
    if (paths.length === 0 || paths.length > 100) throw new Error("Select between one and 100 books for a bulk edit.");
    const uniquePaths = [...new Set(paths)];
    if (uniquePaths.length !== paths.length) throw new Error("The bulk selection contains duplicate books.");
    for (const path of uniquePaths) this.requireBook(path);

    // Validate and normalize the complete patch before touching any book so failed bulk edits are atomic.
    const normalized: BulkBookPatch = {};
    if (patch.title !== undefined) normalized.title = this.text(patch.title, 160, "Title");
    if (patch.author !== undefined) normalized.author = this.text(patch.author, 120, "Author", true);
    if (patch.synopsis !== undefined) normalized.synopsis = this.text(patch.synopsis, 2000, "Synopsis", true);
    if (patch.status !== undefined) {
      if (!["New", "Reading", "On Hold", "Finished"].includes(patch.status)) throw new Error("Choose a supported reading status.");
      normalized.status = patch.status;
    }
    if (patch.progress !== undefined) {
      if (!Number.isInteger(patch.progress) || patch.progress < 0 || patch.progress > 100) throw new Error("Progress must be from 0 to 100.");
      normalized.progress = patch.progress;
    }
    if (patch.startDate !== undefined) {
      if (patch.startDate !== 0 && !validDateKey(patch.startDate)) throw new Error("Start date is invalid.");
      normalized.startDate = patch.startDate;
    }
    if (patch.finishDate !== undefined) {
      if (patch.finishDate !== 0 && !validDateKey(patch.finishDate)) throw new Error("Finish date is invalid.");
      normalized.finishDate = patch.finishDate;
    }
    if (patch.rating !== undefined) {
      if (patch.rating !== null && (!Number.isInteger(patch.rating) || patch.rating < 1 || patch.rating > 5)) throw new Error("Rating must be between one and five stars.");
      normalized.rating = patch.rating;
    }
    if (patch.favorite !== undefined) normalized.favorite = Boolean(patch.favorite);
    if (patch.tags !== undefined) normalized.tags = this.listText(patch.tags, 20, 40, "Tags");
    if (patch.collections !== undefined) normalized.collections = this.listText(patch.collections, 20, 80, "Collections");
    if (patch.review !== undefined) normalized.review = this.text(patch.review, 2000, "Review", true);
    if (Object.keys(normalized).length === 0) throw new Error("Choose at least one bulk field to change.");

    const selected = new Set(uniquePaths);
    const nextBooks = this.state.books.map((book) => {
      if (!selected.has(book.path)) return book;
      const updated = { ...book, ...copy(normalized) };
      if (updated.progress >= 100 || updated.status === "Finished") { updated.progress = 100; updated.status = "Finished"; }
      return updated;
    });
    this.commitBooks(nextBooks);
    return uniquePaths.length;
  }

  resetReadingProgress(path: string): MockBook {
    this.require("reading.state.update");
    const book = this.requireBook(path);
    const updated = { ...book, status: "New" as const, progress: 0, startDate: 0, finishDate: 0,
      currentPage: 0, readingSeconds: 0, sessions: 0, pagesTurned: 0, lastOpenedDate: 0 };
    // Daily journal aggregates are a separate store and intentionally survive this explicit per-book reset.
    this.commitBook(book, updated);
    return copy(updated);
  }

  collections(): string[] { return [...new Set(this.state.books.flatMap((book) => book.collections))].sort(); }

  listDays(): ReadingDay[] {
    this.require("reading.stats.read");
    return copy(this.state.days.slice(-90).sort((a, b) => a.date - b.date));
  }

  stats(period: StatsPeriod, date = MOCK_READER_TODAY): StatsSummary {
    this.require("reading.stats.read");
    if (!validDateKey(date)) throw new Error("Statistics date is invalid.");
    const selected = String(date).padStart(8, "0");
    const selectedOrdinal = dateOrdinal(date);
    const days = this.state.days.filter((day) => {
      if (!validDateKey(day.date)) return false;
      const key = String(day.date).padStart(8, "0");
      if (period === "daily") return day.date === date;
      if (period === "weekly") return dateOrdinal(day.date) >= selectedOrdinal - 6 && dateOrdinal(day.date) <= selectedOrdinal;
      if (period === "monthly") return key.slice(0, 6) === selected.slice(0, 6);
      return key.slice(0, 4) === selected.slice(0, 4);
    }).sort((a, b) => a.date - b.date);
    const active = new Set(this.state.days.filter((day) => validDateKey(day.date) && day.seconds > 0).map((day) => dateOrdinal(day.date)));
    const ordered = [...active].sort((a, b) => a - b);
    let longestStreak = 0, run = 0, prior = -2;
    for (const ordinal of ordered) { run = ordinal === prior + 1 ? run + 1 : 1; longestStreak = Math.max(longestStreak, run); prior = ordinal; }
    let currentStreak = 0;
    for (let ordinal = selectedOrdinal; active.has(ordinal); ordinal--) currentStreak++;
    const seconds = days.reduce((sum, day) => sum + day.seconds, 0);
    const sessions = days.reduce((sum, day) => sum + day.sessions, 0);
    const pages = days.reduce((sum, day) => sum + day.pages, 0);
    return {
      period, date, seconds, sessions, pages, activeDays: days.filter((day) => day.seconds > 0).length,
      currentStreak, longestStreak,
      booksStarted: this.state.books.filter((book) => book.startDate !== 0 || book.progress > 0 || book.sessions > 0).length,
      booksFinished: this.state.books.filter((book) => book.status === "Finished" || book.progress >= 100).length,
      days: copy(days),
    };
  }

  calendar(endDate = MOCK_READER_TODAY, count = 35): Array<ReadingDay & { intensity: number }> {
    this.require("reading.stats.read");
    if (!validDateKey(endDate)) throw new Error("Calendar date is invalid.");
    const end = dateOrdinal(endDate);
    const byDate = new Map(this.state.days.map((day) => [dateOrdinal(day.date), day]));
    return Array.from({ length: Math.min(180, Math.max(1, Math.floor(count))) }, (_, index) => {
      const ordinal = end - (Math.min(180, Math.max(1, Math.floor(count))) - index - 1);
      const date = new Date(ordinal * 86_400_000);
      const key = date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
      const day = byDate.get(ordinal);
      return { date: key, seconds: day?.seconds ?? 0, sessions: day?.sessions ?? 0, pages: day?.pages ?? 0, intensity: Math.min(4, Math.ceil((day?.seconds ?? 0) / 1800)) };
    });
  }

  clips(): ReadingClip[] { this.require("reading.stats.read"); return copy(this.state.clips); }

  addPersonalNote(input: { bookPath: string; quote: string; note: string; date?: DeviceDateKey; page: number }): ReadingClip {
    this.require("reading.stats.read");
    this.requireBook(input.bookPath);
    if (!Number.isInteger(input.page) || input.page < 0 || input.page > 100_000) throw new Error("Page number is invalid.");
    const entry: ReadingClip = {
      id: crypto.randomUUID(), bookPath: input.bookPath, quote: this.text(input.quote, 500, "Highlight"),
      note: this.text(input.note, 1000, "Note", true), date: input.date ?? MOCK_READER_TODAY, page: input.page,
    };
    if (!validDateKey(entry.date)) throw new Error("Note date is invalid.");
    this.commitField("clips", [...this.state.clips, entry].slice(-500));
    return copy(entry);
  }

  updatePersonalNote(id: string, patch: Pick<ReadingClip, "quote" | "note">): ReadingClip {
    this.require("reading.stats.read");
    if (!this.state.clips.some((item) => item.id === id)) throw new Error("That note is no longer available.");
    const quote = this.text(patch.quote, 500, "Highlight");
    const note = this.text(patch.note, 1000, "Note", true);
    const next = this.state.clips.map((item) => item.id === id ? { ...item, quote, note } : item);
    this.commitField("clips", next);
    return copy(next.find((item) => item.id === id)!);
  }

  deletePersonalNote(id: string): void {
    this.require("reading.stats.read");
    const next = this.state.clips.filter((item) => item.id !== id);
    if (next.length === this.state.clips.length) throw new Error("That note is no longer available.");
    this.commitField("clips", next);
  }

  todos(): MockTodo[] { this.require("todo.read"); return copy(this.state.todos); }
  addTodo(title: string): MockTodo {
    this.require("todo.write");
    const task = { id: crypto.randomUUID(), title: this.text(title, 120, "Task"), done: false, priority: 0 };
    this.commitField("todos", [...this.state.todos, task].slice(-100));
    return copy(task);
  }
  updateTodo(id: string, title: string): MockTodo {
    this.require("todo.write");
    if (!this.state.todos.some((todo) => todo.id === id)) throw new Error("Task is no longer available.");
    const cleanTitle = this.text(title, 256, "Task");
    const next = this.state.todos.map((todo) => todo.id === id ? { ...todo, title: cleanTitle } : todo);
    this.commitField("todos", next);
    return copy(next.find((todo) => todo.id === id)!);
  }
  toggleTodo(id: string): void {
    this.require("todo.write");
    if (!this.state.todos.some((todo) => todo.id === id)) throw new Error("Task is no longer available.");
    this.commitField("todos", this.state.todos.map((todo) => todo.id === id ? { ...todo, done: !todo.done } : todo));
  }
  toggleTodoPriority(id: string): void {
    this.require("todo.write");
    if (!this.state.todos.some((todo) => todo.id === id)) throw new Error("Task is no longer available.");
    this.commitField("todos", this.state.todos.map((todo) => todo.id === id ? { ...todo, priority: todo.priority ? 0 : 1 } : todo));
  }
  moveTodo(id: string, direction: -1 | 1): void {
    this.require("todo.write");
    const index = this.state.todos.findIndex((todo) => todo.id === id);
    if (index < 0) throw new Error("Task is no longer available.");
    if (direction !== -1 && direction !== 1) throw new Error("Choose a supported task order direction.");
    const target = index + direction;
    if (target < 0 || target >= this.state.todos.length) return;
    const next = [...this.state.todos];
    [next[index], next[target]] = [next[target]!, next[index]!];
    this.commitField("todos", next);
  }
  deleteTodo(id: string): void {
    this.require("todo.write");
    const next = this.state.todos.filter((todo) => todo.id !== id);
    if (next.length === this.state.todos.length) throw new Error("Task is no longer available.");
    this.commitField("todos", next);
  }
  clearCompletedTodos(): number {
    this.require("todo.write");
    const next = this.state.todos.filter((todo) => !todo.done);
    const removed = this.state.todos.length - next.length;
    if (removed) this.commitField("todos", next);
    return removed;
  }

  getSettings(): MockReaderSettings { this.require("settings.read"); return { ...this.state.settings }; }
  updateSettings(patch: Partial<MockReaderSettings>): MockReaderSettings {
    this.require("settings.write");
    for (const [key, value] of Object.entries(patch)) {
      if (!settingKeys.includes(key as keyof MockReaderSettings) || !isValidSettingValue(key as keyof MockReaderSettings, value)) throw new Error("Choose an available reader setting value.");
    }
    const next = { ...this.state.settings, ...patch };
    this.commitField("settings", next);
    return { ...next };
  }

  async enqueueTransfer(
    name: string,
    sizeBytes: number,
    destination = "/Books",
    source?: Blob,
    options: { signal?: AbortSignal; onIntegrityProgress?: (complete: number, total: number) => void } = {},
  ): Promise<MockTransfer> {
    this.require("files.write");
    const safeName = this.text(name, 180, "Filename");
    if (safeName.includes("/") || safeName.includes("\\")) throw new Error("Use a filename without a folder path.");
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0 || sizeBytes > 512 * 1024 * 1024) throw new Error("The simulated transfer is outside the 512 MiB session limit.");
    if (!this.files.get(destination)?.directory) throw new Error("Choose an available destination folder.");
    if (source && sizeBytes === 0) throw new Error("An empty conversion output cannot be queued.");
    if (source && source.size !== sizeBytes) throw new Error("Converted file size changed before transfer verification.");
    const integrity = source ? await calculateTransferIntegrity(source, { signal: options.signal, onProgress: options.onIntegrityProgress }) : null;
    if (options.signal?.aborted) throw new Error("Transfer file verification canceled.");
    const job: MockTransfer = {
      id: crypto.randomUUID(), name: safeName, sizeBytes, destination, state: "Queued", progress: 0, attempts: 0,
      message: integrity
        ? `Computed ${integrity.chunkHashes.length} SHA-256 chunk hashes locally; waiting in the metadata-only simulation.`
        : "Waiting in the local simulation; no file bytes have been sent.",
      integrity,
    };
    this.transferJobs = [...this.transferJobs, job].slice(-30);
    this.notify();
    return copy(job);
  }

  transfers(): MockTransfer[] { return copy(this.transferJobs); }
  startTransfer(id: string): MockTransfer {
    const job = this.requireTransfer(id);
    if (this.activeTransferId && this.activeTransferId !== id) throw new Error("The simulated reader handles one transfer at a time.");
    if (job.state !== "Queued") throw new Error("Only queued transfers can start.");
    this.activeTransferId = id;
    job.state = "Transferring"; job.progress = 0; job.attempts++;
    job.message = "Simulated local transfer in progress. No device is connected.";
    this.notify();
    return copy(job);
  }
  advanceTransfer(id: string, amount = 0.2): MockTransfer {
    const job = this.requireTransfer(id);
    if (job.state !== "Transferring" || this.activeTransferId !== id) throw new Error("The transfer is not active.");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1) throw new Error("Transfer progress increment is invalid.");
    job.progress = Math.min(1, job.progress + amount);
    if (job.progress >= 1) {
      try {
        this.files.addFile(job.destination, job.name, job.sizeBytes);
        job.state = "Complete"; job.message = "Added a simulated file entry. No file bytes were transmitted.";
      } catch (error) { job.state = "Error"; job.message = error instanceof Error ? error.message : "Simulated transfer failed."; }
      if (job.state === "Complete" && job.integrity) {
        job.message = `Computed ${job.integrity.chunkHashes.length} SHA-256 chunk hashes locally; simulated file entry created. No file bytes were transmitted.`;
      }
      this.activeTransferId = null;
    }
    this.notify();
    return copy(job);
  }
  cancelTransfer(id: string): MockTransfer {
    const job = this.requireTransfer(id);
    if (job.state !== "Transferring") throw new Error("Only an active transfer can be cancelled.");
    job.state = "Cancelled"; job.message = "Cancelled in simulation; no partial file was created."; this.activeTransferId = null; this.notify();
    return copy(job);
  }
  retryTransfer(id: string): MockTransfer {
    const job = this.requireTransfer(id);
    if (job.state !== "Cancelled" && job.state !== "Interrupted" && job.state !== "Error") throw new Error("Only a cancelled or failed transfer can be retried.");
    job.state = "Queued"; job.progress = 0; job.message = "Ready to retry in the local simulation."; this.notify();
    return copy(job);
  }
  interruptTransfer(id: string): MockTransfer {
    const job = this.requireTransfer(id);
    if (job.state !== "Transferring") throw new Error("Only an active transfer can be interrupted.");
    job.state = "Interrupted"; job.message = "View closed before completion; simulated partial file was discarded.";
    this.activeTransferId = null; this.notify(); return copy(job);
  }

  exportStatistics(period: StatsPeriod = "yearly"): Blob {
    this.require("reading.stats.export");
    return new Blob([JSON.stringify({ source: "synthetic-demo", generatedAt: new Date().toISOString(), stats: this.stats(period) }, null, 2)], { type: "application/json" });
  }
  exportJournal(): Blob {
    this.require("reading.stats.export");
    return new Blob([JSON.stringify({ source: "synthetic-demo", generatedAt: new Date().toISOString(), books: this.state.books, days: this.state.days, clips: this.state.clips, todos: this.state.todos }, null, 2)], { type: "application/json" });
  }

  exportUnreadableLocalSnapshot(): Blob {
    if (!this.invalidLocalSnapshot || !this.storage) throw new Error("There is no unreadable local snapshot to recover.");
    let source: string | null;
    try { source = this.storage.getItem(MOCK_READER_STORAGE_KEY); }
    catch { throw new Error("The browser could not read the original local snapshot for download."); }
    if (source === null) throw new Error("The original local snapshot is no longer available in browser storage.");
    return new Blob([source], { type: "application/json" });
  }

  clearLocalData(): void {
    try { this.storage?.removeItem(MOCK_READER_STORAGE_KEY); }
    catch { throw new Error("The browser could not clear this mock reader data locally."); }
    this.state = seedState(this.syntheticLibraryCount);
    this.invalidLocalSnapshot = false;
    this.transferJobs = [];
    this.activeTransferId = null;
    this.notify();
  }

  private loadState(): PersistedDemoState {
    if (!this.storage) return seedState(this.syntheticLibraryCount);
    try {
      const parsed: unknown = JSON.parse(this.storage.getItem(MOCK_READER_STORAGE_KEY) ?? "null");
      if (!isPersistedDemoState(parsed)) {
        if (parsed !== null) this.invalidLocalSnapshot = true;
        return seedState(this.syntheticLibraryCount);
      }
      const candidate = parsed;
      const seed = seedState(this.syntheticLibraryCount);
      const settings = { ...seed.settings };
      for (const [key, value] of Object.entries(candidate.settings)) {
        if (settingKeys.includes(key as keyof MockReaderSettings) && isValidSettingValue(key as keyof MockReaderSettings, value)) Object.assign(settings, { [key]: value });
      }
      return { version: 3, books: copy(candidate.books), days: copy(candidate.days), clips: copy(candidate.clips), todos: copy(candidate.todos), settings };
    } catch { this.invalidLocalSnapshot = true; return seedState(this.syntheticLibraryCount); }
  }

  private persistState(): void {
    if (this.invalidLocalSnapshot) throw new Error("Saved browser-local demo data could not be read. Editing is paused to preserve it; clear the local demo data explicitly to start again.");
    try { this.storage?.setItem(MOCK_READER_STORAGE_KEY, JSON.stringify(this.state)); }
    catch { throw new Error("The browser could not save this mock reader data locally."); }
  }
  private commitField<K extends keyof PersistedDemoState>(field: K, value: PersistedDemoState[K]): void {
    const previous = this.state[field];
    this.state = { ...this.state, [field]: value };
    try { this.persistState(); }
    catch (error) { this.state = { ...this.state, [field]: previous }; throw error; }
    this.notify();
  }
  private commitBook(previous: MockBook, updated: MockBook): void {
    this.commitBooks(this.state.books.map((book) => book === previous ? updated : book));
  }
  private commitBooks(nextBooks: MockBook[]): void {
    const previousBooks = this.state.books;
    this.state.books = nextBooks;
    try { this.persistState(); }
    catch (error) { this.state.books = previousBooks; throw error; }
    this.notify();
  }
  private notify(): void { this.revision++; for (const listener of this.listeners) listener(); }
  private require(capability: DeviceCapability): void { if (!this.hasCapability(capability)) throw new Error(`The selected simulated profile does not provide ${capability}.`); }
  private requireBook(path: string): MockBook { const book = this.state.books.find((item) => item.path === path); if (!book) throw new Error("That book is no longer available."); return book; }
  private requireTransfer(id: string): MockTransfer { const job = this.transferJobs.find((item) => item.id === id); if (!job) throw new Error("That transfer is no longer available."); return job; }
  private text(value: string, maximum: number, label: string, allowEmpty = false): string {
    const clean = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
    if ((!allowEmpty && !clean) || clean.length > maximum) throw new Error(`${label} must be ${allowEmpty ? "at most" : "1 to"} ${maximum} characters.`);
    return clean;
  }
  private listText(values: readonly string[], maximumItems: number, maximumLength: number, label: string): string[] {
    if (values.length > maximumItems) throw new Error(`${label} may contain at most ${maximumItems} items.`);
    return [...new Set(values.map((value) => this.text(value, maximumLength, label)).filter(Boolean))];
  }
}

let demoApi: MockReaderApi | null = null;
function browserStorage(): StorageLike | undefined { try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; } }
export function getDemoReaderApi(): MockReaderApi {
  if (!demoApi) demoApi = new MockReaderApi(browserStorage());
  return demoApi;
}

export function resetDemoReaderApiForTest(): void { demoApi = null; }

export const deviceStatusLabels: readonly ReadingStatus[] = ["New", "Reading", "On Hold", "Finished"];
export const deviceThemeOptions = ["Classic", "Lyra", "Lyra Extended", "Rounded Raff", "Folio Nooir", "Carousel"] as const;
export const deviceFontOptions = ["Noto Serif", "Noto Sans · legacy, resolves to Serif"] as const;
export const deviceFontSizeOptions = ["12 pt", "14 pt", "16 pt", "18 pt"] as const;
export const deviceSleepScreenOptions = ["Dark", "Light", "Custom image", "Book cover", "None", "Quick resume", "Page overlay"] as const;
export const deviceParagraphAlignmentOptions = ["Justified", "Left", "Center", "Right", "Book style"] as const;
