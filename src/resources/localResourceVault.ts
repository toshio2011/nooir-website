import { deviceProfiles, type DeviceId } from "../deviceCatalog";
import { sha256Hex } from "../installer/manifest";

export const LOCAL_RESOURCE_DB = "nooir-local-resources-v1";
export const LOCAL_RESOURCE_STORE = "resources";
export const LOCAL_RESOURCE_CONTENT_STORE = "contents";
export const MAX_LOCAL_RESOURCE_BYTES = 16 * 1024 * 1024;
export const MAX_LOCAL_RESOURCE_VAULT_BYTES = 128 * 1024 * 1024;
export const MAX_LOCAL_RESOURCE_COUNT = 512;

export type LocalResourceKind = "translation" | "hyphenation" | "bitmap-font" | "native-font" | "dictionary" | "offline-bundle";
export type LocalResource = {
  id: string;
  filename: string;
  kind: LocalResourceKind;
  bytes: number;
  sha256: string;
  profiles: DeviceId[];
  importedAt: number;
};

const knownProfiles = new Set(deviceProfiles.map((profile) => profile.id));
const kinds = new Set<LocalResourceKind>(["translation", "hyphenation", "bitmap-font", "native-font", "dictionary", "offline-bundle"]);

export function validateLocalResourceImport(file: File, kind: LocalResourceKind, profiles: readonly string[]): void {
  if (!(file instanceof Blob) || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_LOCAL_RESOURCE_BYTES) {
    throw new Error(`Choose a non-empty file no larger than ${MAX_LOCAL_RESOURCE_BYTES / 1024 / 1024} MiB.`);
  }
  if (!kinds.has(kind)) throw new Error("Choose a supported Nooir resource type.");
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._()\-]{0,159}$/u.test(file.name) || /[\\/]/.test(file.name)) {
    throw new Error("The resource filename is invalid.");
  }
  if (!profiles.length || profiles.some((profile) => !knownProfiles.has(profile as DeviceId)) || new Set(profiles).size !== profiles.length) {
    throw new Error("Select one or more known device profiles.");
  }
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local resource storage request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Local resource storage was interrupted."));
    transaction.onerror = (event) => {
      // Safari/WebKit can leave transaction.error null while the request which
      // aborted the transaction still carries the actionable DOMException.
      const requestError = (event.target as IDBRequest | null)?.error;
      reject(requestError ?? transaction.error ?? new Error("Local resource storage failed."));
    };
  });
}

export function createLocalResourceVault(options: {
  indexedDB?: IDBFactory;
  databaseName?: string;
  now?: () => number;
  makeId?: () => string;
} = {}) {
  const factory = options.indexedDB ?? globalThis.indexedDB;
  const databaseName = options.databaseName ?? LOCAL_RESOURCE_DB;
  const now = options.now ?? Date.now;
  const makeId = options.makeId ?? (() => {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  });
  let openPromise: Promise<IDBDatabase> | undefined;
  const database = () => {
    if (!factory) return Promise.reject(new Error("This browser does not provide local file storage."));
    openPromise ??= new Promise((resolve, reject) => {
      const request = factory.open(databaseName, 2);
      request.onupgradeneeded = (event) => {
        const db = request.result;
        const transaction = request.transaction;
        if (!transaction) { reject(new Error("Local resource storage could not start its schema update.")); return; }
        const metadata = db.objectStoreNames.contains(LOCAL_RESOURCE_STORE)
          ? transaction.objectStore(LOCAL_RESOURCE_STORE)
          : db.createObjectStore(LOCAL_RESOURCE_STORE, { keyPath: "id" });
        if (!metadata.indexNames.contains("profile")) metadata.createIndex("profile", "profiles", { multiEntry: true });
        if (!db.objectStoreNames.contains(LOCAL_RESOURCE_CONTENT_STORE)) db.createObjectStore(LOCAL_RESOURCE_CONTENT_STORE);
        // Version 1 kept Blobs beside metadata. Move only during upgrade; all normal listing is metadata-only.
        if (event.oldVersion === 1) {
          const contents = transaction.objectStore(LOCAL_RESOURCE_CONTENT_STORE);
          const cursorRequest = metadata.openCursor();
          cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor) return;
            const old = cursor.value as LocalResource & { content?: Blob };
            if (old.content instanceof Blob) {
              contents.put(old.content, old.id);
              delete old.content;
              cursor.update(old);
            }
            cursor.continue();
          };
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Local resource storage could not be opened."));
      request.onblocked = () => reject(new Error("Close another Nooir tab before updating local resource storage."));
    });
    return openPromise;
  };

  return {
    async importFile(file: File, kind: LocalResourceKind, profiles: readonly DeviceId[]): Promise<LocalResource> {
      validateLocalResourceImport(file, kind, profiles);
      // Persist raw bytes instead of a Blob/File. WebKit IndexedDB can reject
      // a sliced File with "Error preparing Blob/File data" on commit.
      const fileBytes = await file.arrayBuffer();
      const digest = await sha256Hex(new Uint8Array(fileBytes));
      const record: LocalResource = {
        id: makeId(), filename: file.name, kind, bytes: file.size, sha256: digest,
        profiles: [...profiles], importedAt: now(),
      };
      const db = await database();
      const transaction = db.transaction([LOCAL_RESOURCE_STORE, LOCAL_RESOURCE_CONTENT_STORE], "readwrite");
      const done = transactionDone(transaction);
      let failure: Error | undefined;
      const metadata = transaction.objectStore(LOCAL_RESOURCE_STORE);
      const all = metadata.getAll();
      all.onsuccess = () => {
        const records = all.result as LocalResource[];
        if (records.length >= MAX_LOCAL_RESOURCE_COUNT || records.reduce((total, item) => total + item.bytes, 0) + file.size > MAX_LOCAL_RESOURCE_VAULT_BYTES) {
          failure = new Error("Browser resource storage is full. Remove an older resource before importing another.");
          transaction.abort();
          return;
        }
        metadata.add(record);
        transaction.objectStore(LOCAL_RESOURCE_CONTENT_STORE).add(fileBytes.slice(0), record.id);
      };
      try { await done; } catch (error) { throw failure ?? error; }
      return record;
    },
    async list(profile?: DeviceId): Promise<LocalResource[]> {
      const db = await database();
      const transaction = db.transaction(LOCAL_RESOURCE_STORE, "readonly");
      const store = transaction.objectStore(LOCAL_RESOURCE_STORE);
      const query = profile ? store.index("profile").getAll(profile) : store.getAll();
      const records = await requestValue(query as IDBRequest<LocalResource[]>);
      await transactionDone(transaction);
      return records.sort((a, b) => b.importedAt - a.importedAt || a.filename.localeCompare(b.filename));
    },
    async getContent(id: string): Promise<Blob> {
      const db = await database();
      const transaction = db.transaction([LOCAL_RESOURCE_STORE, LOCAL_RESOURCE_CONTENT_STORE], "readonly");
      const metadataRequest = transaction.objectStore(LOCAL_RESOURCE_STORE).get(id) as IDBRequest<LocalResource | undefined>;
      const contentRequest = transaction.objectStore(LOCAL_RESOURCE_CONTENT_STORE).get(id) as IDBRequest<Blob | ArrayBuffer | undefined>;
      const [metadata, storedContent] = await Promise.all([requestValue(metadataRequest), requestValue(contentRequest)]);
      await transactionDone(transaction);
      const content = storedContent instanceof Blob ? storedContent
        : storedContent instanceof ArrayBuffer ? new Blob([storedContent], { type: "application/octet-stream" })
        : null;
      if (!metadata || !(content instanceof Blob) || content.size !== metadata.bytes ||
          await sha256Hex(new Uint8Array(await content.arrayBuffer())) !== metadata.sha256) {
        throw new Error("The saved local resource failed its size or SHA-256 check.");
      }
      return content;
    },
    async remove(id: string): Promise<void> {
      const db = await database();
      const transaction = db.transaction([LOCAL_RESOURCE_STORE, LOCAL_RESOURCE_CONTENT_STORE], "readwrite");
      transaction.objectStore(LOCAL_RESOURCE_STORE).delete(id);
      transaction.objectStore(LOCAL_RESOURCE_CONTENT_STORE).delete(id);
      await transactionDone(transaction);
    },
    async close(): Promise<void> {
      const db = await openPromise;
      db?.close();
      openPromise = undefined;
    },
  };
}
