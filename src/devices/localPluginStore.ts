import type { CrossPointWebPlugin } from "./crossPointPluginHost";

const DATABASE = "nooir-local-plugin-library-v1";
const STORE = "plugins";
const MAX_STORED_BYTES = 6 * 1024 * 1024;
const SAFE_MIMES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml", "text/plain", "application/octet-stream"]);

export function isLocalPluginRecord(value: unknown): value is CrossPointWebPlugin {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join(",") !== "assets,description,mount,name,script,title" ||
      typeof record.name !== "string" || !/^[A-Za-z0-9_-]{1,23}$/.test(record.name) ||
      typeof record.title !== "string" || record.title.length < 1 || record.title.length > 80 ||
      typeof record.description !== "string" || record.description.length > 240 ||
      typeof record.mount !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(record.mount) ||
      typeof record.script !== "string" || !Array.isArray(record.assets) || record.assets.length > 63) return false;
  let total = new TextEncoder().encode(record.script).byteLength;
  if (total > 1024 * 1024) return false;
  const paths = new Set<string>();
  for (const asset of record.assets) {
    if (!asset || typeof asset !== "object" || Array.isArray(asset)) return false;
    const file = asset as Record<string, unknown>;
    if (Object.keys(file).sort().join(",") !== "base64,mime,path" || typeof file.path !== "string" ||
        file.path.split("/").some((part) => !/^[A-Za-z0-9._-]{1,80}$/.test(part) || part === "." || part === "..") ||
        typeof file.mime !== "string" || !SAFE_MIMES.has(file.mime) || typeof file.base64 !== "string" ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.base64) || paths.has(file.path)) return false;
    paths.add(file.path);
    total += file.base64.length;
    if (total > MAX_STORED_BYTES) return false;
  }
  return true;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide local plugin storage."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "name" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local plugin storage."));
    request.onblocked = () => reject(new Error("Local plugin storage is busy in another tab. Close the other Nooir tab and try again."));
  });
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      let result: T;
      request.onsuccess = () => { result = request.result; };
      transaction.oncomplete = () => resolve(result!);
      request.onerror = () => reject(request.error ?? new Error("Local plugin storage operation failed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Local plugin storage operation was interrupted."));
    });
  } finally { db.close(); }
}

/** Saves only user-selected plugin bytes, locally in this browser. Never sends plugin content to a server. */
export function saveLocalPlugin(plugin: CrossPointWebPlugin): Promise<IDBValidKey> {
  if (!isLocalPluginRecord(plugin)) {
    return Promise.reject(new Error("The selected plugin is outside the supported local storage bounds."));
  }
  return withStore("readwrite", (store) => store.put(plugin));
}

export async function listLocalPlugins(): Promise<CrossPointWebPlugin[]> {
  const stored: unknown = await withStore("readonly", (store) => store.getAll());
  if (!Array.isArray(stored) || stored.some((record) => !isLocalPluginRecord(record))) throw new Error("Saved plugin data is malformed. Remove this local plugin entry and import it again.");
  return (stored as CrossPointWebPlugin[]).sort((a, b) => a.title.localeCompare(b.title));
}

export function removeLocalPlugin(name: string): Promise<undefined> {
  return withStore("readwrite", (store) => store.delete(name));
}
