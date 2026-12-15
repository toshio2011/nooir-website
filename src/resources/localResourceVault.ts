import { deviceProfiles, type DeviceId } from "../deviceCatalog";
import { sha256Hex } from "../installer/manifest";

export const LOCAL_RESOURCE_DB = "nooir-local-resources-v1";
export const LOCAL_RESOURCE_STORE = "resources";
export const MAX_LOCAL_RESOURCE_BYTES = 16 * 1024 * 1024;

export type LocalResourceKind = "translation" | "hyphenation" | "bitmap-font" | "native-font" | "dictionary" | "offline-bundle";
export type LocalResource = {
  id: string;
  filename: string;
  kind: LocalResourceKind;
  bytes: number;
  sha256: string;
  profiles: DeviceId[];
  importedAt: number;
  content: Blob;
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
    transaction.onerror = () => reject(transaction.error ?? new Error("Local resource storage failed."));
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
      const request = factory.open(databaseName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(LOCAL_RESOURCE_STORE, { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Local resource storage could not be opened."));
      request.onblocked = () => reject(new Error("Close another Nooir tab before updating local resource storage."));
    });
    return openPromise;
  };

  return {
    async importFile(file: File, kind: LocalResourceKind, profiles: readonly DeviceId[]): Promise<LocalResource> {
      validateLocalResourceImport(file, kind, profiles);
      const digest = await sha256Hex(new Uint8Array(await file.arrayBuffer()));
      const record: LocalResource = {
        id: makeId(), filename: file.name, kind, bytes: file.size, sha256: digest,
        profiles: [...profiles], importedAt: now(), content: file.slice(0, file.size, "application/octet-stream"),
      };
      const db = await database();
      const transaction = db.transaction(LOCAL_RESOURCE_STORE, "readwrite");
      transaction.objectStore(LOCAL_RESOURCE_STORE).add(record);
      await transactionDone(transaction);
      return record;
    },
    async list(profile?: DeviceId): Promise<LocalResource[]> {
      const db = await database();
      const transaction = db.transaction(LOCAL_RESOURCE_STORE, "readonly");
      const records = await requestValue(transaction.objectStore(LOCAL_RESOURCE_STORE).getAll() as IDBRequest<LocalResource[]>);
      await transactionDone(transaction);
      return records.filter((resource) => !profile || resource.profiles.includes(profile))
        .sort((a, b) => b.importedAt - a.importedAt || a.filename.localeCompare(b.filename));
    },
    async remove(id: string): Promise<void> {
      const db = await database();
      const transaction = db.transaction(LOCAL_RESOURCE_STORE, "readwrite");
      transaction.objectStore(LOCAL_RESOURCE_STORE).delete(id);
      await transactionDone(transaction);
    },
    async close(): Promise<void> {
      const db = await openPromise;
      db?.close();
      openPromise = undefined;
    },
  };
}
