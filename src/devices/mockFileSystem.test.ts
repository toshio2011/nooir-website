import { describe, expect, it } from "vitest";
import { MAX_FILE_PAGE_SIZE, MockFileSystem } from "./mockFileSystem";

describe("synthetic paginated device filesystem", () => {
  it("bounds pages and searches a large generated library without rendering every row", () => {
    const filesystem = new MockFileSystem(5000);
    const first = filesystem.list("/Books/Large sample collection", { pageSize: 500 });
    expect(first.totalEntries).toBe(5000);
    expect(first.pageSize).toBe(MAX_FILE_PAGE_SIZE);
    expect(first.entries).toHaveLength(MAX_FILE_PAGE_SIZE);
    expect(first.entries[0]?.name).toBe("Synthetic book 00001.epub");

    const latePage = filesystem.list("/Books/Large sample collection", { page: 99, pageSize: 50 });
    expect(latePage.entries).toHaveLength(50);
    expect(latePage.entries[0]?.name).toBe("Synthetic book 04951.epub");
    const filtered = filesystem.list("/Books/Large sample collection", { query: "book 04200" });
    expect(filtered.totalEntries).toBe(1);
    expect(filtered.entries[0]?.name).toBe("Synthetic book 04200.epub");
  });

  it("sorts and filters only direct children of a folder", () => {
    const filesystem = new MockFileSystem(100);
    const folders = filesystem.list("/Books", { type: "folders" });
    expect(folders.entries.map((entry) => entry.name)).toEqual(["Comics", "Large sample collection"]);
    const bySize = filesystem.list("/Books", { type: "files", sort: "size" });
    expect(bySize.entries.map((entry) => entry.name)).toEqual(["Synthetic Sample.epub"]);
    expect(filesystem.list("/Books/Comics").entries.map((entry) => entry.name)).toEqual(["Generated chapter.cbz"]);
  });

  it("creates, renames, moves, and recursively deletes simulated entries", () => {
    const filesystem = new MockFileSystem(10);
    const folder = filesystem.createFolder("/Books", "Reading now");
    filesystem.rename(folder.path, "Currently reading");
    filesystem.move("/Books/Currently reading", "/Downloads");
    expect(filesystem.list("/Downloads").entries.map((entry) => entry.path)).toEqual(["/Downloads/Currently reading"]);

    const removed = filesystem.delete("/Books/Comics");
    expect(removed).toBe(2);
    expect(() => filesystem.list("/Books/Comics")).toThrow("folder is no longer available");
  });

  it("rejects duplicate names, invalid paths, and moving a directory into itself", () => {
    const filesystem = new MockFileSystem(1);
    expect(() => filesystem.createFolder("/Books", "Comics")).toThrow("already exists");
    expect(() => filesystem.createFolder("/Books", "../Secrets")).toThrow("without slashes");
    filesystem.createFolder("/Books/Comics", "Nested");
    expect(() => filesystem.move("/Books/Comics", "/Books/Comics/Nested")).toThrow("cannot be moved into itself");
  });
});
