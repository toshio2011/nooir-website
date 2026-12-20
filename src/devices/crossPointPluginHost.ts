import { parseJsonNoDuplicateKeys } from "./canonicalJson";

export type CrossPointWebPlugin = {
  name: string;
  title: string;
  description: string;
  mount: string;
  script: string;
  assets: Array<{ path: string; mime: string; base64: string }>;
};

const MAX_PLUGIN_SCRIPT = 1024 * 1024;
const MAX_PLUGIN_BYTES = 4 * 1024 * 1024;
const MAX_PLUGIN_FILES = 64;
const validSegment = /^[A-Za-z0-9._-]{1,80}$/;

function relativePath(file: File): string {
  const withPath = file as File & { webkitRelativePath?: string };
  return (withPath.webkitRelativePath || file.name).replace(/\\/g, "/").replace(/^\/+/, "");
}

function pluginLocation(path: string): { priority: number; name: string; path: string } | null {
  const parts = path.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || !validSegment.test(part))) return null;
  for (let index = 0; index < parts.length; index += 1) {
    const first = parts[index];
    const second = parts[index + 1];
    let priority = -1;
    let rootLength = 0;
    if (first === ".crosspoint" && second === "plugins") { priority = 0; rootLength = 2; }
    else if (first === "plugins") { priority = 1; rootLength = 1; }
    else if (first === ".plugins") { priority = 2; rootLength = 1; }
    if (priority >= 0) {
      const name = parts[index + rootLength];
      if (!name || !validSegment.test(name) || parts.length <= index + rootLength + 1) return null;
      return { priority, name, path: parts.slice(index + rootLength + 1).join("/") };
    }
  }
  if (parts.length === 1) return { priority: 3, name: "local-plugin", path: parts[0]! };
  const name = parts[0] === "plugin.js" ? "local-plugin" : parts[0]!;
  return { priority: 3, name: name.slice(0, 23) || "local-plugin", path: parts.slice(1).join("/") };
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += step) binary += String.fromCharCode(...bytes.subarray(offset, offset + step));
  return btoa(binary);
}

/** Discovers CrossPoint's documented SD plugin folder layout from user-selected files. */
export async function discoverCrossPointPlugins(files: File[]): Promise<CrossPointWebPlugin[]> {
  if (files.length > 512) throw new Error("Select at most 512 files for plugin discovery.");
  const groups = new Map<string, { priority: number; name: string; files: Array<{ file: File; path: string }> }>();
  for (const file of files) {
    const location = pluginLocation(relativePath(file));
    if (!location) continue;
    const key = `${location.priority}\0${location.name}`;
    const group = groups.get(key) ?? { priority: location.priority, name: location.name, files: [] };
    group.files.push({ file, path: location.path });
    groups.set(key, group);
  }
  const ordered = [...groups.values()].sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));
  const chosen = new Map<string, (typeof ordered)[number]>();
  for (const group of ordered) if (!chosen.has(group.name)) chosen.set(group.name, group);
  const output: CrossPointWebPlugin[] = [];
  for (const group of chosen.values()) {
    if (group.files.some(({ path }) => path === ".installing")) continue;
    const scriptFile = group.files.find(({ path }) => path === "plugin.js")?.file;
    if (!scriptFile) continue;
    if (group.name.length > 23 || !/^[A-Za-z0-9_-]+$/.test(group.name)) throw new Error("CrossPoint plugin IDs must contain 1–23 ASCII letters, numbers, underscores or hyphens.");
    if (scriptFile.size > MAX_PLUGIN_SCRIPT || group.files.length > MAX_PLUGIN_FILES) throw new Error(`CrossPoint plugin ${group.name} exceeds the script or file-count limit.`);
    const total = group.files.reduce((sum, item) => sum + item.file.size, 0);
    if (total > MAX_PLUGIN_BYTES) throw new Error(`CrossPoint plugin ${group.name} exceeds the 4 MiB local preview limit.`);
    const byPath = new Map(group.files.map((item) => [item.path, item.file]));
    const manifestFile = byPath.get("manifest.json");
    let metadata: { title?: string; description?: string; mount?: string } = {};
    if (manifestFile) {
      if (manifestFile.size > 16 * 1024) throw new Error(`CrossPoint plugin ${group.name} manifest exceeds 16 KiB.`);
      const value = parseJsonNoDuplicateKeys(await manifestFile.text());
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`CrossPoint plugin ${group.name} manifest is malformed.`);
      const raw = value as Record<string, unknown>;
      if (("title" in raw && (typeof raw.title !== "string" || raw.title.length < 1 || raw.title.length > 80)) ||
          ("description" in raw && (typeof raw.description !== "string" || raw.description.length > 240)) ||
          ("mount" in raw && (typeof raw.mount !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(raw.mount)))) {
        throw new Error(`CrossPoint plugin ${group.name} manifest metadata is invalid.`);
      }
      metadata = { ...(typeof raw.title === "string" ? { title: raw.title } : {}),
        ...(typeof raw.description === "string" ? { description: raw.description } : {}),
        ...(typeof raw.mount === "string" ? { mount: raw.mount } : {}) };
    }
    const assets: CrossPointWebPlugin["assets"] = [];
    for (const { file, path } of group.files) {
      if (path === "plugin.js" || path === "manifest.json" || path === ".installing") continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml", "text/plain", "application/octet-stream"].includes(file.type)
        ? file.type : "application/octet-stream";
      assets.push({ path, mime, base64: toBase64(bytes) });
    }
    output.push({ name: group.name, title: metadata.title ?? group.name, description: metadata.description ?? "",
      mount: metadata.mount ?? "settings", script: await scriptFile.text(), assets });
  }
  return output;
}
