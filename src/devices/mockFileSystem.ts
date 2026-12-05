export type MockFileEntry = {
  name: string;
  path: string;
  sizeBytes: number;
  directory: boolean;
};

export type FileSort = "name" | "size" | "type";

export type FilePage = {
  path: string;
  page: number;
  pageSize: number;
  totalEntries: number;
  entries: readonly MockFileEntry[];
};

export const MAX_FILE_PAGE_SIZE = 100;
const directoryEntry = (path: string): MockFileEntry => ({ name: path.split("/").at(-1) || "", path, sizeBytes: 0, directory: true });

function normalizePath(path: string): string {
  const parts = path.split("/").filter(Boolean);
  if (parts.some((part) => part === "." || part === ".." || /[\\\u0000-\u001f\u007f]/.test(part))) throw new Error("That folder path is not valid.");
  return parts.length ? `/${parts.join("/")}` : "/";
}

function validateName(name: string): string {
  const clean = name.trim();
  if (!clean || clean.length > 100 || /[\\/\u0000-\u001f\u007f]/.test(clean) || clean === "." || clean === "..") {
    throw new Error("Use a name of 1–100 characters without slashes or control characters.");
  }
  return clean;
}

/**
 * In-memory filesystem used only by the device companion simulation and its
 * tests. Live device adapters must provide server-side paging and must not
 * download a full library before rendering a page.
 */
export class MockFileSystem {
  private readonly entries = new Map<string, MockFileEntry>();

  constructor(syntheticBookCount = 5000) {
    this.entries.set("/", directoryEntry("/"));
    for (const path of ["/Books", "/Downloads", "/Fonts", "/Books/Comics", "/Books/Large sample collection"]) {
      this.entries.set(path, directoryEntry(path));
    }
    this.entries.set("/Books/Synthetic Sample.epub", {
      name: "Synthetic Sample.epub", path: "/Books/Synthetic Sample.epub", sizeBytes: 16384, directory: false,
    });
    this.entries.set("/Books/Comics/Generated chapter.cbz", {
      name: "Generated chapter.cbz", path: "/Books/Comics/Generated chapter.cbz", sizeBytes: 32768, directory: false,
    });
    const count = Math.max(0, Math.min(100_000, Math.floor(syntheticBookCount)));
    for (let index = 1; index <= count; index++) {
      const name = `Synthetic book ${String(index).padStart(5, "0")}.epub`;
      const path = `/Books/Large sample collection/${name}`;
      this.entries.set(path, { name, path, sizeBytes: 8192 + (index % 37) * 1024, directory: false });
    }
  }

  list(pathInput: string, options: { page?: number; pageSize?: number; query?: string; type?: "all" | "files" | "folders"; sort?: FileSort } = {}): FilePage {
    const path = normalizePath(pathInput);
    const parent = this.entries.get(path);
    if (!parent?.directory) throw new Error("That folder is no longer available.");
    const query = options.query?.trim().toLocaleLowerCase() ?? "";
    const type = options.type ?? "all";
    const sort = options.sort ?? "name";
    const pageSize = Math.max(1, Math.min(MAX_FILE_PAGE_SIZE, Math.floor(options.pageSize ?? 50)));
    const page = Math.max(0, Math.floor(options.page ?? 0));
    const entries = [...this.entries.values()].filter((entry) => {
      if (entry.path === "/") return false;
      const separator = path === "/" ? "/" : `${path}/`;
      const relative = entry.path.startsWith(separator) ? entry.path.slice(separator.length) : "";
      if (!relative || relative.includes("/")) return false;
      if (type === "files" && entry.directory || type === "folders" && !entry.directory) return false;
      return !query || entry.name.toLocaleLowerCase().includes(query);
    });
    entries.sort((left, right) => {
      if (left.directory !== right.directory) return left.directory ? -1 : 1;
      let result = sort === "size" ? left.sizeBytes - right.sizeBytes : sort === "type"
        ? extension(left.name).localeCompare(extension(right.name)) || left.name.localeCompare(right.name)
        : left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" });
      if (result === 0) result = left.name.localeCompare(right.name);
      return result;
    });
    return { path, page, pageSize, totalEntries: entries.length, entries: entries.slice(page * pageSize, (page + 1) * pageSize) };
  }

  folders(): readonly MockFileEntry[] {
    return [...this.entries.values()].filter((entry) => entry.directory).sort((left, right) => left.path.localeCompare(right.path));
  }

  get(pathInput: string): MockFileEntry | undefined {
    return this.entries.get(normalizePath(pathInput));
  }

  createFolder(parentPathInput: string, rawName: string): MockFileEntry {
    const parentPath = normalizePath(parentPathInput);
    this.requireFolder(parentPath);
    const name = validateName(rawName);
    const path = join(parentPath, name);
    if (this.entries.has(path)) throw new Error("A file or folder with that name already exists.");
    const entry = { ...directoryEntry(path), name };
    this.entries.set(path, entry);
    return entry;
  }

  addFile(parentPathInput: string, rawName: string, sizeBytes: number): MockFileEntry {
    const parentPath = normalizePath(parentPathInput);
    this.requireFolder(parentPath);
    const name = validateName(rawName);
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0 || sizeBytes > 512 * 1024 * 1024) throw new Error("The simulated file size is outside the supported range.");
    const path = join(parentPath, name);
    if (this.entries.has(path)) throw new Error("A file or folder with that name already exists.");
    const entry: MockFileEntry = { name, path, sizeBytes, directory: false };
    this.entries.set(path, entry);
    return entry;
  }

  rename(pathInput: string, rawName: string): MockFileEntry {
    const path = normalizePath(pathInput);
    const existing = this.entries.get(path);
    if (!existing || path === "/") throw new Error("That file or folder is no longer available.");
    const name = validateName(rawName);
    const parentPath = parentOf(path);
    const nextPath = join(parentPath, name);
    if (nextPath !== path && this.entries.has(nextPath)) throw new Error("A file or folder with that name already exists.");
    this.relocate(path, nextPath, name);
    return this.entries.get(nextPath)!;
  }

  move(pathInput: string, targetPathInput: string): MockFileEntry {
    const path = normalizePath(pathInput);
    const targetPath = normalizePath(targetPathInput);
    const existing = this.entries.get(path);
    if (!existing || path === "/") throw new Error("That file or folder is no longer available.");
    this.requireFolder(targetPath);
    if (targetPath === parentOf(path)) return existing;
    if (existing.directory && (targetPath === path || targetPath.startsWith(`${path}/`))) throw new Error("A folder cannot be moved into itself.");
    const nextPath = join(targetPath, existing.name);
    if (this.entries.has(nextPath)) throw new Error("A file or folder with that name already exists.");
    this.relocate(path, nextPath, existing.name);
    return this.entries.get(nextPath)!;
  }

  delete(pathInput: string): number {
    const path = normalizePath(pathInput);
    if (path === "/" || !this.entries.has(path)) throw new Error("That file or folder is no longer available.");
    const prefix = `${path}/`;
    const removed = [...this.entries.keys()].filter((candidate) => candidate === path || candidate.startsWith(prefix));
    for (const candidate of removed) this.entries.delete(candidate);
    return removed.length;
  }

  private requireFolder(path: string): void {
    if (!this.entries.get(path)?.directory) throw new Error("Choose an available destination folder.");
  }

  private relocate(oldPath: string, newPath: string, newName: string): void {
    const prefix = `${oldPath}/`;
    const related = [...this.entries.values()].filter((entry) => entry.path === oldPath || entry.path.startsWith(prefix));
    for (const entry of related) this.entries.delete(entry.path);
    for (const entry of related) {
      const suffix = entry.path.slice(oldPath.length);
      const path = `${newPath}${suffix}`;
      this.entries.set(path, { ...entry, path, name: entry.path === oldPath ? newName : entry.name });
    }
  }
}

function extension(name: string): string {
  return name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLocaleLowerCase() : "";
}

function parentOf(path: string): string {
  const separator = path.lastIndexOf("/");
  return separator <= 0 ? "/" : path.slice(0, separator);
}

function join(parent: string, name: string): string {
  return parent === "/" ? `/${name}` : `${parent}/${name}`;
}
