import { canonicalManifestPayload, sha256Hex } from "./manifest";
import { BACKUP_CHUNK_BYTES, validateFirmwareBackupRange, type BackupDeviceIdentity, type BackupRange } from "./backupContainer";
import { identifyLayout, referenceLayouts, verifySelectedDevice } from "./partition";

export const BACKUP_RESUME_DATABASE = "nooir-backup-temporary-v1";
export const BACKUP_RESUME_TTL_MS = 30 * 60 * 1000;
export const BACKUP_RESUME_MAX_TTL_MS = 60 * 60 * 1000;
export const BACKUP_RESUME_MAX_BYTES = 32 * 1024 * 1024;
export const BACKUP_RESUME_SESSION_STORAGE_KEY = "nooir.backup.resume.tab-session.v1";

type ResumeSessionRecord = {
  id: string;
  tabSessionId: string;
  bindingSha256: string;
  expectedBytes: number;
  completedBytes: number;
  nextChunkIndex: number;
  createdAt: number;
  expiresAt: number;
  key: CryptoKey;
};

type StoredChunk = {
  sessionId: string;
  index: number;
  iv: ArrayBuffer;
  ciphertext: ArrayBuffer;
  byteLength: number;
  sha256: string;
};

export type BackupResumeScope = {
  kind: "firmware-full" | "firmware-partition";
  range: BackupRange;
  byteLength: number;
};

export type BackupResumeContext = {
  sessionStorage: Pick<Storage, "getItem" | "setItem">;
  device: BackupDeviceIdentity;
  /** Stable per-device token from an owner-approved read-only identity probe. Never stored in plaintext. */
  deviceIdentityToken: string;
  scope: BackupResumeScope;
  acceptTemporaryLocalStorage: boolean;
  ttlMs?: number;
};

export type BackupResumeState = {
  id: string;
  expectedBytes: number;
  completedBytes: number;
  nextChunkIndex: number;
  createdAt: number;
  expiresAt: number;
  remainingMs: number;
};

export type BackupResumeSession = BackupResumeState & {
  state(): Promise<BackupResumeState>;
  append(bytes: Uint8Array): Promise<BackupResumeState>;
  readChunk(index: number): Promise<Uint8Array>;
  discard(): Promise<void>;
};

export type BackupResumeVaultOptions = {
  indexedDB?: IDBFactory;
  cryptoProvider?: Crypto;
  databaseName?: string;
  now?: () => number;
  estimateStorage?: () => Promise<{ quota?: number; usage?: number }>;
};

function randomHex(cryptoProvider: Crypto, byteCount: number): string {
  const bytes = cryptoProvider.getRandomValues(new Uint8Array(byteCount));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Per-tab session token survives reloads but is not shared with other tabs. */
export function getBackupTabSessionId(
  sessionStorage: Pick<Storage, "getItem" | "setItem"> = globalThis.sessionStorage,
  cryptoProvider: Crypto = globalThis.crypto,
): string {
  const existing = sessionStorage.getItem(BACKUP_RESUME_SESSION_STORAGE_KEY);
  if (existing && /^[a-f0-9]{32}$/i.test(existing)) return existing;
  const created = randomHex(cryptoProvider, 16);
  sessionStorage.setItem(BACKUP_RESUME_SESSION_STORAGE_KEY, created);
  return created;
}

function validateContext(context: BackupResumeContext, cryptoProvider: Crypto): { tabSessionId: string; expiresIn: number } {
  if (context.acceptTemporaryLocalStorage !== true) throw new Error("Resumable backups require explicit approval to use expiring temporary browser storage.");
  if (!context.sessionStorage) throw new Error("This browser does not provide tab-scoped session storage for backup resume.");
  const { device } = context;
  if (device.identitySource !== "read-only-diagnostic" || device.modelId === "unknown" || !device.chipName ||
      !device.boardRevision || !device.selectedModelMatchesLayout || device.layoutId === "unknown" ||
      !device.flashSizeBytes || !device.partitionTableSha256) {
    throw new Error("Resumable firmware backup requires complete read-only device and layout diagnostics.");
  }
  if (identifyLayout(device.partitions) !== device.layoutId ||
      !referenceLayouts.some((profile) => profile.id === device.layoutId && profile.compatibleDevices.includes(device.modelId as Exclude<BackupDeviceIdentity["modelId"], "unknown">)) ||
      !verifySelectedDevice({ chipName: device.chipName, layout: device.layoutId }, device.modelId)) {
    throw new Error("Resumable backup diagnostics do not match a supported exact device profile.");
  }
  if (!/^[a-f0-9]{64}$/i.test(context.deviceIdentityToken)) throw new Error("A verified per-device identity token is required to resume a firmware backup.");
  if (!Number.isSafeInteger(context.scope.byteLength) || context.scope.byteLength <= 0 || context.scope.byteLength > BACKUP_RESUME_MAX_BYTES) {
    throw new Error(`Resumable backups are limited to ${BACKUP_RESUME_MAX_BYTES / 1024 / 1024} MiB per capture on this browser.`);
  }
  validateFirmwareBackupRange(context.scope.kind, device, context.scope.range, context.scope.byteLength);
  const ttlMs = context.ttlMs ?? BACKUP_RESUME_TTL_MS;
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 60_000 || ttlMs > BACKUP_RESUME_MAX_TTL_MS) {
    throw new Error("Temporary backup expiry must be between one minute and one hour.");
  }
  const tabSessionId = getBackupTabSessionId(context.sessionStorage, cryptoProvider);
  return { tabSessionId, expiresIn: ttlMs };
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Browser temporary storage request failed."));
  });
}

function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Browser temporary storage transaction was canceled."));
    transaction.onerror = () => reject(transaction.error ?? new Error("Browser temporary storage transaction failed."));
  });
}

function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains("sessions")) database.createObjectStore("sessions", { keyPath: "id" });
      if (!database.objectStoreNames.contains("chunks")) {
        const chunks = database.createObjectStore("chunks", { keyPath: ["sessionId", "index"] });
        chunks.createIndex("sessionId", "sessionId", { unique: false });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB is unavailable for temporary backup storage."));
    request.onblocked = () => reject(new Error("Temporary backup storage is blocked by another open tab."));
  });
}

function deleteSessionRecords(database: IDBDatabase, id: string): Promise<void> {
  const transaction = database.transaction(["sessions", "chunks"], "readwrite");
  const sessions = transaction.objectStore("sessions");
  const chunks = transaction.objectStore("chunks");
  sessions.delete(id);
  const cursorRequest = chunks.index("sessionId").openKeyCursor(IDBKeyRange.only(id));
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (cursor) {
      chunks.delete(cursor.primaryKey);
      cursor.continue();
    }
  };
  return transactionResult(transaction);
}

export function createBackupResumeVault(options: BackupResumeVaultOptions = {}) {
  const factory = options.indexedDB ?? globalThis.indexedDB;
  const cryptoProvider = options.cryptoProvider ?? globalThis.crypto;
  const databaseName = options.databaseName ?? BACKUP_RESUME_DATABASE;
  const now = options.now ?? Date.now;
  const estimateStorage = options.estimateStorage ?? (async () => {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return {};
    const estimate = await navigator.storage.estimate();
    return { quota: estimate.quota, usage: estimate.usage };
  });
  if (!factory || !cryptoProvider?.subtle) throw new Error("This browser lacks IndexedDB or Web Crypto needed for temporary backup storage.");
  let databasePromise: Promise<IDBDatabase> | undefined;
  const database = () => databasePromise ??= openDatabase(factory, databaseName);

  async function clearExpired(): Promise<number> {
    const db = await database();
    const transaction = db.transaction("sessions", "readonly");
    const all = await requestResult(transaction.objectStore("sessions").getAll() as IDBRequest<ResumeSessionRecord[]>);
    await transactionResult(transaction);
    const expired = all.filter((session) => session.expiresAt <= now());
    for (const session of expired) await deleteSessionRecords(db, session.id);
    return expired.length;
  }

  async function bindingFor(context: BackupResumeContext): Promise<{ tabSessionId: string; bindingSha256: string; ttlMs: number }> {
    const checked = validateContext(context, cryptoProvider);
    const { device } = context;
    const value = {
      tabSessionId: checked.tabSessionId,
      deviceIdentityToken: context.deviceIdentityToken.toLowerCase(),
      device: {
        modelId: device.modelId, identitySource: device.identitySource, chipName: device.chipName,
        boardRevision: device.boardRevision, firmwareIdentity: device.firmwareIdentity,
        selectedModelMatchesLayout: device.selectedModelMatchesLayout, flashSizeBytes: device.flashSizeBytes,
        layoutId: device.layoutId, partitionTableSha256: device.partitionTableSha256?.toLowerCase(),
        partitions: [...device.partitions].sort((a, b) => a.offset - b.offset),
      },
      scope: context.scope,
    };
    return { tabSessionId: checked.tabSessionId, bindingSha256: await sha256Hex(new TextEncoder().encode(canonicalManifestPayload(value)), cryptoProvider), ttlMs: checked.expiresIn };
  }

  async function getSession(id: string, bindingSha256: string, tabSessionId: string): Promise<ResumeSessionRecord> {
    const db = await database();
    const transaction = db.transaction("sessions", "readonly");
    const record = await requestResult(transaction.objectStore("sessions").get(id) as IDBRequest<ResumeSessionRecord | undefined>);
    await transactionResult(transaction);
    if (!record) throw new Error("Resumable backup session was not found or has expired.");
    if (record.expiresAt <= now()) {
      await deleteSessionRecords(db, id);
      throw new Error("Resumable backup expired and its temporary chunks were deleted.");
    }
    if (record.tabSessionId !== tabSessionId) throw new Error("Resumable backup belongs to a different browser tab session.");
    if (record.bindingSha256 !== bindingSha256) throw new Error("Device identity, firmware, partition layout or backup range changed; resume was refused.");
    return record;
  }

  async function makeHandle(id: string, context: BackupResumeContext): Promise<BackupResumeSession> {
    const binding = await bindingFor(context);
    const record = await getSession(id, binding.bindingSha256, binding.tabSessionId);

    async function state(): Promise<BackupResumeState> {
      const current = await getSession(id, binding.bindingSha256, binding.tabSessionId);
      const db = await database();
      const tx = db.transaction("chunks", "readonly");
      const keys = await requestResult(tx.objectStore("chunks").index("sessionId").getAllKeys(IDBKeyRange.only(id)) as IDBRequest<IDBValidKey[]>);
      await transactionResult(tx);
      if (keys.length !== current.nextChunkIndex || keys.some((key, index) => !Array.isArray(key) || key[0] !== id || key[1] !== index)) {
        throw new Error("Temporary backup chunk journal is incomplete or out of order.");
      }
      return {
        id, expectedBytes: current.expectedBytes, completedBytes: current.completedBytes,
        nextChunkIndex: current.nextChunkIndex, createdAt: current.createdAt, expiresAt: current.expiresAt,
        remainingMs: Math.max(0, current.expiresAt - now()),
      };
    }

    return {
      id, expectedBytes: record.expectedBytes, completedBytes: record.completedBytes,
      nextChunkIndex: record.nextChunkIndex, createdAt: record.createdAt, expiresAt: record.expiresAt,
      remainingMs: Math.max(0, record.expiresAt - now()), state,
      async append(bytes: Uint8Array): Promise<BackupResumeState> {
        const current = await getSession(id, binding.bindingSha256, binding.tabSessionId);
        if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0 || bytes.byteLength > BACKUP_CHUNK_BYTES) {
          throw new Error(`A resumable backup chunk must contain 1 to ${BACKUP_CHUNK_BYTES} bytes.`);
        }
        if (current.completedBytes + bytes.byteLength > current.expectedBytes) throw new Error("Temporary backup chunk exceeds the declared range length.");
        const digest = await sha256Hex(bytes, cryptoProvider);
        const iv = new Uint8Array(new ArrayBuffer(12));
        cryptoProvider.getRandomValues(iv);
        const additionalData = new TextEncoder().encode(`${id}:${current.nextChunkIndex}:${binding.bindingSha256}`);
        const plaintext = Uint8Array.from(bytes).buffer;
        const ciphertext = await cryptoProvider.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, current.key, plaintext);
        const db = await database();
        const tx = db.transaction(["sessions", "chunks"], "readwrite");
        const sessions = tx.objectStore("sessions");
        const chunks = tx.objectStore("chunks");
        let failure: Error | undefined;
        const request = sessions.get(id);
        request.onsuccess = () => {
          const latest = request.result as ResumeSessionRecord | undefined;
          if (!latest || latest.expiresAt <= now() || latest.tabSessionId !== binding.tabSessionId ||
              latest.bindingSha256 !== binding.bindingSha256 || latest.nextChunkIndex !== current.nextChunkIndex ||
              latest.completedBytes !== current.completedBytes || latest.completedBytes + bytes.byteLength > latest.expectedBytes) {
            failure = new Error("Resumable backup changed or expired while saving a chunk.");
            tx.abort();
            return;
          }
          const storedIv = iv.slice().buffer;
          chunks.add({ sessionId: id, index: latest.nextChunkIndex, iv: storedIv, ciphertext, byteLength: bytes.byteLength, sha256: digest } satisfies StoredChunk);
          sessions.put({ ...latest, nextChunkIndex: latest.nextChunkIndex + 1, completedBytes: latest.completedBytes + bytes.byteLength } satisfies ResumeSessionRecord);
        };
        try { await transactionResult(tx); }
        catch (error) { throw failure ?? new Error(`Temporary backup chunk could not be saved: ${error instanceof Error ? error.message : String(error)}`); }
        return state();
      },
      async readChunk(index: number): Promise<Uint8Array> {
        const current = await getSession(id, binding.bindingSha256, binding.tabSessionId);
        if (!Number.isSafeInteger(index) || index < 0 || index >= current.nextChunkIndex) throw new Error("Requested backup chunk is outside the completed journal.");
        const db = await database();
        const tx = db.transaction("chunks", "readonly");
        const chunk = await requestResult(tx.objectStore("chunks").get([id, index]) as IDBRequest<StoredChunk | undefined>);
        await transactionResult(tx);
        if (!chunk || chunk.byteLength < 1 || chunk.byteLength > BACKUP_CHUNK_BYTES || !/^[a-f0-9]{64}$/.test(chunk.sha256)) {
          throw new Error("Temporary backup chunk metadata is missing or malformed.");
        }
        const aad = new TextEncoder().encode(`${id}:${index}:${binding.bindingSha256}`);
        let plaintext: ArrayBuffer;
        try { plaintext = await cryptoProvider.subtle.decrypt({ name: "AES-GCM", iv: chunk.iv, additionalData: aad }, current.key, chunk.ciphertext); }
        catch { throw new Error("Temporary backup chunk authentication failed; do not use this capture."); }
        const bytes = new Uint8Array(plaintext);
        if (bytes.byteLength !== chunk.byteLength || await sha256Hex(bytes, cryptoProvider) !== chunk.sha256) {
          throw new Error("Temporary backup chunk checksum failed; do not use this capture.");
        }
        return bytes;
      },
      async discard(): Promise<void> {
        const db = await database();
        await deleteSessionRecords(db, id);
      },
    };
  }

  return {
    async create(context: BackupResumeContext): Promise<BackupResumeSession> {
      const binding = await bindingFor(context);
      await clearExpired();
      const estimate: { quota?: number; usage?: number } = await estimateStorage().catch(() => ({}));
      if (typeof estimate.quota === "number" && typeof estimate.usage === "number" &&
          estimate.quota - estimate.usage < context.scope.byteLength + Math.ceil(context.scope.byteLength * 0.1)) {
        throw new Error("Browser storage does not have enough estimated free space for this temporary backup.");
      }
      const db = await database();
      const read = db.transaction("sessions", "readonly");
      const sessions = await requestResult(read.objectStore("sessions").getAll() as IDBRequest<ResumeSessionRecord[]>);
      await transactionResult(read);
      if (sessions.length >= 2 || sessions.reduce((total, session) => total + session.expectedBytes, 0) + context.scope.byteLength > BACKUP_RESUME_MAX_BYTES) {
        throw new Error("Temporary backup storage is full; delete an existing capture before starting another.");
      }
      const createdAt = now();
      const id = randomHex(cryptoProvider, 16);
      const key = await cryptoProvider.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      const record: ResumeSessionRecord = {
        id, tabSessionId: binding.tabSessionId, bindingSha256: binding.bindingSha256,
        expectedBytes: context.scope.byteLength, completedBytes: 0, nextChunkIndex: 0,
        createdAt, expiresAt: createdAt + binding.ttlMs, key,
      };
      const tx = db.transaction("sessions", "readwrite");
      tx.objectStore("sessions").add(record);
      await transactionResult(tx);
      return makeHandle(id, context);
    },
    async resume(id: string, context: BackupResumeContext): Promise<BackupResumeSession> {
      if (!/^[a-f0-9]{32}$/i.test(id)) throw new Error("Resumable backup identifier is invalid.");
      await clearExpired();
      return makeHandle(id, context);
    },
    clearExpired,
    async close(): Promise<void> {
      if (databasePromise) (await databasePromise).close();
      databasePromise = undefined;
    },
  };
}
