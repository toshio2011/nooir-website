import { randomBytes, createHash, verify, X509Certificate, createPrivateKey, createPublicKey, timingSafeEqual } from "node:crypto";
import { promises as fs, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, ViteDevServer } from "vite";
import { canonicalJson } from "./canonicalJson";
import { parseDeviceSessionEnvelope, DEVICE_SESSION_SCHEMA, type DeviceCapabilityGrant, type DeviceIdentity } from "./sessionProtocol";
import { parseSyncRequest, SYNC_SCHEMA, MAX_SYNC_BATCH_BYTES, type SyncRequest, type SyncResponse } from "./syncProtocol";

const MAX_BODY = MAX_SYNC_BATCH_BYTES;
const MAX_FILE_BYTES = 128 * 1024;
const MAX_FILES = 64;
const FILE_ACK_MEDIA = "application/vnd.nooir.sync.v1+json";
const MAX_STORE = 4 * 1024 * 1024;
const MAX_RECORDS = 2048;
const MAX_RECEIPTS = 1024;
const SESSION_MS = 15 * 60 * 1000;
const CHALLENGE_MS = 60 * 1000;
const API = "/api/dev/v1";

type DeviceFixture = { identity: DeviceIdentity; publicKeyPem: string; capabilities: readonly DeviceCapabilityGrant[] };
type StoredFile = { name: string; bytes: number; sha256: string; base64: string };
type RelayStore = {
  schema: "nooir-local-relay-store/1";
  sequence: number;
  records: Record<string, { revision: string; payload: Record<string, unknown> }>;
  receipts: Record<string, { digest: string; response: SyncResponse }>;
  files: Record<string, StoredFile>;
};
export type DevRelayOptions = {
  expectedOrigin: string;
  storagePath: string;
  devices: Readonly<Record<string, DeviceFixture>>;
  now?: () => number;
  beforePersist?: () => void | Promise<void>;
  /** Synthetic files available to the opt-in development fixture only. */
  files?: Readonly<Record<string, { name: string; bytes: Uint8Array }>>;
  /** Opaque upload IDs issued by a development test harness. */
  uploadIds?: ReadonlySet<string>;
};

type Challenge = { nonce: string; expiresAt: number };
type Session = { deviceId: string; expiresAt: number; capabilities: readonly DeviceCapabilityGrant[] };

const emptyStore = (): RelayStore => ({ schema: "nooir-local-relay-store/1", sequence: 0, records: {}, receipts: {}, files: {} });
const tokenKey = (clientId: string, requestId: string) => `${clientId}\u0000${requestId}`;
const recordKey = (kind: string, entityId: string) => `${kind}\u0000${entityId}`;
const publicKeyId = (pem: string) => createHash("sha256").update(pem.replace(/-----[^-]+-----|\s/g, ""), "base64").digest("hex");
const json = (res: ServerResponse, status: number, body: unknown, contentType = "application/json; charset=utf-8") => {
  res.statusCode = status; res.setHeader("content-type", contentType); res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
};
const validFileId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
const validFileName = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 128 &&
  !/[\\/\u0000-\u001f\u007f]/.test(value) && value !== "." && value !== "..";
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const encodeFile = (name: string, bytes: Uint8Array): StoredFile => ({
  name, bytes: bytes.byteLength, sha256: digest(bytes), base64: Buffer.from(bytes).toString("base64"),
});
const decodeFile = (file: StoredFile): Buffer => Buffer.from(file.base64, "base64");

async function readFileBody(req: IncomingMessage, expectedBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of req) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > expectedBytes || size > MAX_FILE_BYTES) throw Object.assign(new Error("File upload exceeds its declared length or fixture limit."), { status: 413 });
      chunks.push(bytes);
    }
  } catch (error) {
    if ((error as { status?: number }).status) throw error;
    throw Object.assign(new Error("File upload was interrupted; retry with the same upload ID and bytes."), { status: 400 });
  }
  if (size !== expectedBytes) throw Object.assign(new Error("File upload length does not match Content-Length."), { status: 400 });
  return Buffer.concat(chunks);
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request exceeds the Sync v1 body limit."), { status: 413 });
    chunks.push(bytes);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 }); }
}

function loadStore(raw: string): RelayStore {
  const value = JSON.parse(raw) as Partial<RelayStore>;
  const files = value.files ?? {};
  if (value.schema !== "nooir-local-relay-store/1" || !Number.isSafeInteger(value.sequence) || Number(value.sequence) < 0 || !value.records || !value.receipts ||
      !files || typeof files !== "object" || Array.isArray(files) || Object.keys(value.records).length > MAX_RECORDS ||
      Object.keys(value.receipts).length > MAX_RECEIPTS || Object.keys(files).length > MAX_FILES) {
    throw new Error("Local relay store is invalid; it was left untouched.");
  }
  for (const [id, file] of Object.entries(files)) {
    if (!validFileId(id) || !file || !validFileName(file.name) || !Number.isSafeInteger(file.bytes) || file.bytes < 1 ||
        file.bytes > MAX_FILE_BYTES || !/^[a-f0-9]{64}$/.test(file.sha256) || typeof file.base64 !== "string") {
      throw new Error("Local relay file record is invalid; it was left untouched.");
    }
    const bytes = decodeFile(file);
    if (bytes.byteLength !== file.bytes || bytes.toString("base64") !== file.base64 || digest(bytes) !== file.sha256) {
      throw new Error("Local relay file digest is invalid; it was left untouched.");
    }
  }
  return { schema: "nooir-local-relay-store/1", sequence: Number(value.sequence), records: value.records, receipts: value.receipts, files };
}

export function createDevRelayMiddleware(options: DevRelayOptions) {
  const challenges = new Map<string, Challenge>();
  const sessions = new Map<string, Session>();
  const now = options.now ?? Date.now;
  let queue: Promise<void> = Promise.resolve();

  const readStore = async (): Promise<RelayStore> => {
    try {
      const info = await fs.stat(options.storagePath);
      if (info.size > MAX_STORE) throw new Error("Local relay store exceeds its 4 MiB safety limit.");
      return loadStore(await fs.readFile(options.storagePath, "utf8"));
    } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyStore(); throw error; }
  };

  const persist = async (store: RelayStore) => {
    try { await options.beforePersist?.(); } catch { throw Object.assign(new Error("Temporary storage failure; no Sync changes were committed."), { status: 503 }); }
    const bytes = Buffer.from(JSON.stringify(store));
    if (bytes.length > MAX_STORE) throw new Error("Local relay store is full; export or reset the development fixture before retrying.");
    const path = resolve(options.storagePath);
    await fs.mkdir(dirname(path), { recursive: true, mode: 0o700 });
    const temp = `${path}.${randomBytes(8).toString("hex")}.tmp`;
    const handle = await fs.open(temp, "wx", 0o600);
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    try {
      await fs.rename(temp, path);
      if (process.platform !== "win32") {
        const directory = await fs.open(dirname(path), "r");
        try { await directory.sync(); } finally { await directory.close(); }
      }
    } catch (error) { await fs.rm(temp, { force: true }); throw error; }
  };

  const transact = async <T>(run: () => Promise<T>): Promise<T> => {
    let release!: () => void;
    const next = new Promise<void>((resolve) => { release = resolve; });
    const previous = queue; queue = previous.then(() => next);
    await previous;
    try { return await run(); } finally { release(); }
  };

  return async (req: IncomingMessage, res: ServerResponse, next?: (error?: unknown) => void) => {
    const url = new URL(req.url ?? "/", "https://localhost");
    if (!url.pathname.startsWith(API)) { next?.(); return; }
    const origin = req.headers.origin;
    if (origin !== options.expectedOrigin || req.headers.host !== new URL(options.expectedOrigin).host) { json(res, 403, { error: "origin-denied" }); return; }
    res.setHeader("vary", "Origin"); res.setHeader("access-control-allow-origin", options.expectedOrigin);
    res.setHeader("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("access-control-allow-headers", "authorization, content-type, x-nooir-sha256");
    if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
    if (req.method === "POST" && !/^application\/json(?:;|$)/i.test(String(req.headers["content-type"] ?? ""))) { json(res, 415, { error: "json-required" }); return; }

    try {
      const path = url.pathname.slice(API.length);
      if (req.method === "POST" && path === "/pair/challenges") {
        const input = await readBody(req);
        if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 0) { json(res, 400, { error: "challenge-request-invalid" }); return; }
        const challengeId = randomBytes(24).toString("base64url");
        const challenge = { nonce: randomBytes(32).toString("base64url"), expiresAt: now() + CHALLENGE_MS };
        for (const [id, value] of challenges) if (value.expiresAt <= now()) challenges.delete(id);
        if (challenges.size >= 128) { json(res, 429, { error: "pairing-capacity" }); return; }
        challenges.set(challengeId, challenge);
        json(res, 200, { challengeId, nonce: challenge.nonce, expiresAt: challenge.expiresAt }); return;
      }
      if (req.method === "POST" && path === "/pair/sessions") {
        const body = await readBody(req) as Record<string, unknown>;
        if (!body || Object.keys(body).sort().join(",") !== "challengeId,deviceId,identity,keyId,origin,signature") { json(res, 400, { error: "pairing-request-invalid" }); return; }
        const challengeId = typeof body?.challengeId === "string" ? body.challengeId : "";
        const challenge = challenges.get(challengeId); challenges.delete(challengeId);
        const deviceId = typeof body?.deviceId === "string" ? body.deviceId : "";
        const device = options.devices[deviceId];
        if (!challenge || challenge.expiresAt <= now() || !device || body.origin !== options.expectedOrigin || !body.identity ||
            body.keyId !== publicKeyId(device.publicKeyPem) || canonicalJson(body.identity) !== canonicalJson(device.identity) ||
            typeof body.signature !== "string") { json(res, 401, { error: "pairing-proof-denied" }); return; }
        const proof = canonicalJson({ schema: "nooir-pairing-proof/1", challengeId, nonce: challenge.nonce, origin: options.expectedOrigin, identity: device.identity, keyId: publicKeyId(device.publicKeyPem) });
        let valid = false;
        try { valid = verify("sha256", Buffer.from(proof), device.publicKeyPem, Buffer.from(body.signature, "base64url")); } catch { valid = false; }
        if (!valid) { json(res, 401, { error: "pairing-proof-denied" }); return; }
        const expiresAt = now() + SESSION_MS, sessionId = randomBytes(24).toString("base64url"), bearer = randomBytes(32).toString("base64url");
        const envelope = parseDeviceSessionEnvelope({
          schema: DEVICE_SESSION_SCHEMA, apiVersion: "1", origin: options.expectedOrigin, identity: device.identity,
          proof: { challengeId, keyId: publicKeyId(device.publicKeyPem), signature: body.signature },
          authorization: { sessionId, expiresAt, capabilities: device.capabilities },
        });
        for (const [id, value] of sessions) if (value.expiresAt <= now()) sessions.delete(id);
        if (sessions.size >= 128) { json(res, 429, { error: "session-capacity" }); return; }
        sessions.set(bearer, { deviceId, expiresAt, capabilities: device.capabilities });
        res.setHeader("authorization", `Bearer ${bearer}`);
        json(res, 201, envelope); return;
      }
      const auth = typeof req.headers.authorization === "string" ? /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(req.headers.authorization) : null;
      const token = auth?.[1], session = token ? sessions.get(token) : undefined;
      if (!session || session.expiresAt <= now()) { if (token) sessions.delete(token); json(res, 401, { error: "session-required" }); return; }
      const hasCapability = (name: string) => session.capabilities.some((grant) => grant.name === name && grant.version === 1);
      if (req.method === "PUT" && path === "/files") {
        if (!hasCapability("files.write")) { json(res, 403, { error: "scope-denied" }); return; }
        const fileId = url.searchParams.get("id");
        const contentLength = req.headers["content-length"];
        const expectedBytes = typeof contentLength === "string" && /^(0|[1-9][0-9]{0,5})$/.test(contentLength) ? Number(contentLength) : 0;
        const expectedSha256 = req.headers["x-nooir-sha256"];
        if (!validFileId(fileId) || !options.uploadIds?.has(fileId) ||
            String(req.headers["content-type"] ?? "").toLowerCase() !== "application/octet-stream" ||
            !expectedBytes || expectedBytes > MAX_FILE_BYTES || typeof expectedSha256 !== "string" || !/^[a-f0-9]{64}$/.test(expectedSha256)) {
          json(res, 400, { error: "file-envelope-invalid" }); return;
        }
        const bytes = await readFileBody(req, expectedBytes);
        const actualSha256 = digest(bytes);
        if (actualSha256 !== expectedSha256) { json(res, 400, { error: "file-digest-mismatch" }); return; }
        const result = await transact(async () => {
          const store = await readStore();
          const prior = store.files[fileId];
          if (prior) {
            if (prior.sha256 !== actualSha256 || prior.bytes !== expectedBytes) {
              throw Object.assign(new Error("Upload ID is already bound to different file bytes."), { status: 409 });
            }
            return { file: prior, replayed: true };
          }
          if (Object.keys(store.files).length >= MAX_FILES) throw Object.assign(new Error("Development file capacity is full."), { status: 507 });
          const file = encodeFile(fileId, bytes);
          const next: RelayStore = { ...store, files: { ...store.files, [fileId]: file } };
          await persist(next);
          return { file, replayed: false };
        });
        if (result.replayed) res.setHeader("x-nooir-replayed", "true");
        json(res, 200, { schema: "nooir.files.ack.v1", id: fileId, bytes: String(result.file.bytes), sha256: result.file.sha256 }, FILE_ACK_MEDIA); return;
      }
      if (req.method === "GET" && path === "/files") {
        if (!hasCapability("files.read")) { json(res, 403, { error: "scope-denied" }); return; }
        const fileId = url.searchParams.get("id");
        if (!validFileId(fileId)) { json(res, 404, { error: "file-missing" }); return; }
        const stored = (await readStore()).files[fileId];
        const seeded = options.files?.[fileId];
        const file = stored ?? (seeded && validFileName(seeded.name) && seeded.bytes.byteLength > 0 && seeded.bytes.byteLength <= MAX_FILE_BYTES
          ? encodeFile(seeded.name, seeded.bytes) : undefined);
        if (!file) { json(res, 404, { error: "file-missing" }); return; }
        const bytes = decodeFile(file);
        res.statusCode = 200;
        res.setHeader("content-type", "application/octet-stream");
        res.setHeader("content-length", String(file.bytes));
        res.setHeader("x-nooir-sha256", file.sha256);
        res.setHeader("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);
        res.setHeader("cache-control", "no-store");
        res.end(bytes); return;
      }
      if (req.method === "POST" && path === "/session/revoke") {
        sessions.delete(token!); json(res, 200, { revoked: true }); return;
      }
      if (req.method === "GET" && path === "/device") {
        if (!session.capabilities.some((grant) => grant.name === "device.read" && grant.version === 1)) { json(res, 403, { error: "scope-denied" }); return; }
        const device = options.devices[session.deviceId]; json(res, 200, { identity: device.identity, capabilities: session.capabilities }); return;
      }
      if (req.method === "POST" && path === "/sync/changes") {
        if (!session.capabilities.some((grant) => grant.name === "sync.push" && grant.version === 1)) { json(res, 403, { error: "scope-denied" }); return; }
        const rawRequest = await readBody(req);
        let request: SyncRequest;
        try { request = parseSyncRequest(rawRequest); }
        catch { throw Object.assign(new Error("Sync v1 request is invalid."), { status: 400 }); }
        if (request.deviceId !== session.deviceId) { json(res, 403, { error: "device-mismatch" }); return; }
        const digest = createHash("sha256").update(canonicalJson(request)).digest("hex");
        const key = tokenKey(request.clientId, request.requestId);
        const result = await transact(async () => {
          const store = await readStore();
          const receipt = store.receipts[key];
          if (receipt) {
            if (receipt.digest !== digest) throw Object.assign(new Error("Idempotency key was reused with different request content."), { status: 409 });
            return { response: receipt.response, replayed: true };
          }
          if (Object.keys(store.receipts).length >= MAX_RECEIPTS) throw Object.assign(new Error("Sync receipt capacity is full; no writes were applied."), { status: 507 });
          const records = { ...store.records }, acceptedChangeIds: string[] = [], conflicts = [];
          let sequence = store.sequence;
          for (const change of request.changes) {
            const key = recordKey(change.kind, change.entityId), current = records[key];
            if ((current?.revision ?? null) !== change.baseRevision) {
              conflicts.push({ changeId: change.changeId, serverRevision: current?.revision ?? "0", serverPayload: current?.payload ?? {} });
              continue;
            }
            if (!current && Object.keys(records).length >= MAX_RECORDS) throw Object.assign(new Error("Sync entity capacity is full; no writes were applied."), { status: 507 });
            records[key] = { revision: `r${++sequence}`, payload: change.payload };
            acceptedChangeIds.push(change.changeId);
          }
          const response: SyncResponse = { schema: SYNC_SCHEMA, requestId: request.requestId, acceptedChangeIds, conflicts, nextCursor: String(sequence) };
          const next: RelayStore = { schema: "nooir-local-relay-store/1", sequence, records, receipts: { ...store.receipts, [key]: { digest, response } }, files: store.files };
          await persist(next);
          return { response, replayed: false };
        });
        if (result.replayed) res.setHeader("x-nooir-replayed", "true");
        json(res, 200, result.response); return;
      }
      json(res, 404, { error: "not-found" });
    } catch (error) {
      const tagged = typeof (error as { status?: unknown }).status === "number";
      const status = tagged ? Number((error as { status: number }).status) : 500;
      const message = tagged && error instanceof Error ? error.message : status === 500 ? "request-failed" : "request-invalid";
      json(res, status, { error: message });
    }
  };
}

/** Opt-in Vite dev server only. Never added to the production build. */
export function nooirDevRelayPlugin(): Plugin {
  const enabled = process.env.NOOIR_ENABLE_DEV_RELAY === "1";
  if (!enabled) return { name: "nooir-dev-relay-disabled" };
  if (process.env.NODE_ENV === "production") throw new Error("The Nooir local relay fixture cannot run in production.");
  const certPath = process.env.NOOIR_DEV_TLS_CERT, keyPath = process.env.NOOIR_DEV_TLS_KEY;
  const publicKeyPath = process.env.NOOIR_DEV_DEVICE_PUBLIC_KEY, devicePath = process.env.NOOIR_DEV_DEVICE_JSON;
  if (!certPath || !keyPath || !publicKeyPath || !devicePath) throw new Error("Set NOOIR_DEV_TLS_CERT, NOOIR_DEV_TLS_KEY, NOOIR_DEV_DEVICE_PUBLIC_KEY and NOOIR_DEV_DEVICE_JSON for the explicit simulator fixture.");
  const cert = readFileSync(certPath), key = readFileSync(keyPath);
  if (process.platform !== "win32" && (statSync(keyPath).mode & 0o077)) throw new Error("Development TLS private-key file permissions must be owner-only.");
  const certificate = new X509Certificate(cert), privateKey = createPrivateKey(key);
  const certPublic = certificate.publicKey.export({ type: "spki", format: "der" });
  const keyPublic = createPublicKey(privateKey).export({ type: "spki", format: "der" });
  if (!certificate.checkHost("localhost") || !certificate.checkIP("127.0.0.1") || certificate.validFromDate.getTime() > Date.now() || certificate.validToDate.getTime() <= Date.now() || certPublic.length !== keyPublic.length || !timingSafeEqual(certPublic, keyPublic)) {
    throw new Error("Development TLS certificate must be currently valid, match its private key, and cover localhost plus 127.0.0.1.");
  }
  const expectedOrigin = process.env.NOOIR_DEV_RELAY_ORIGIN ?? "https://localhost:5173";
  if (new URL(expectedOrigin).protocol !== "https:" || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(expectedOrigin).hostname)) throw new Error("Development relay origin must be an HTTPS loopback origin.");
  const deviceData = JSON.parse(readFileSync(devicePath, "utf8")) as { identity: DeviceIdentity; capabilities: DeviceCapabilityGrant[] };
  const publicKeyPem = readFileSync(publicKeyPath, "utf8");
  const plugin: Plugin = {
    name: "nooir-local-companion-relay-fixture",
    apply: "serve",
    config: () => ({ server: { host: "127.0.0.1", https: { cert, key } } }),
    configureServer(server: ViteDevServer) {
      const host = server.config.server.host;
      if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") throw new Error("The development relay must bind to loopback only.");
      const api = createDevRelayMiddleware({ expectedOrigin, storagePath: process.env.NOOIR_DEV_RELAY_STORE ?? resolve(".nooir-dev-relay-state.json"), devices: { [deviceData.identity.deviceId]: { ...deviceData, publicKeyPem } } });
      server.middlewares.use((req, res, next) => { void api(req, res, next); });
    },
  };
  return plugin;
}


