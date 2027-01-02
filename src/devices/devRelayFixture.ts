import { randomBytes, createHash, verify, X509Certificate, createPrivateKey, createPublicKey, timingSafeEqual } from "node:crypto";
import { promises as fs, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, ViteDevServer } from "vite";
import { canonicalJson } from "./canonicalJson.ts";
import { parseDeviceSessionEnvelope, DEVICE_SESSION_SCHEMA, type DeviceCapabilityGrant, type DeviceIdentity } from "./sessionProtocol.ts";
import { parseSyncRequest, SYNC_SCHEMA, MAX_SYNC_BATCH_BYTES, type SyncRequest, type SyncResponse } from "./syncProtocol.ts";

const MAX_BODY = MAX_SYNC_BATCH_BYTES;
const MAX_FILE_BYTES = 128 * 1024;
const MAX_FILES = 64;
const FILE_ACK_MEDIA = "application/vnd.nooir.sync.v1+json";
const MAX_STORE = 4 * 1024 * 1024;
const MAX_RECORDS = 2048;
const MAX_RECEIPTS = 1024;
const MAX_GRANTS = 512;
const MAX_ACTIONS = 512;
const MAX_REQUEST_KEYS = 2048;
const MAX_GRANT_QUEUE = 4;
const MAX_GRANT_JSON = 1024;
const MAX_ACTION_JSON = 4096;
const MAX_ACK_JSON = 512;
const MAX_GRANT_LIFETIME = 24 * 60 * 60 * 1000;
const MAX_ACTION_LIFETIME = 24 * 60 * 60 * 1000;
const SESSION_MS = 15 * 60 * 1000;
const CHALLENGE_MS = 60 * 1000;
const API = "/api/dev/v1";

type DeviceFixture = { identity: DeviceIdentity; publicKeyPem: string; capabilities: readonly DeviceCapabilityGrant[] };
type StoredFile = { name: string; bytes: number; sha256: string; base64: string };
export type WebsiteSessionFixture = { userId: string; pairedDeviceIds: readonly string[] };
type FileGrantOperation = "download_to_device" | "upload_from_device";
type StoredGrant = {
  grantId: string; requestId: string; requestDigest: string; ownerUserId: string; deviceId: string; fileId: string;
  operation: FileGrantOperation; path: string; filename: string; overwrite: boolean; expiresAt: number;
  bytes: number; sha256: string; state: "pending" | "acknowledged" | "expired" | "revoked";
  uploadedReceipt?: { bytes: number; sha256: string };
};
type StoredPluginAction = {
  actionId: string; requestId: string; requestDigest: string; ownerUserId: string; deviceId: string; pluginId: string;
  version: string; catalogSha256: string; action: "install" | "update" | "remove" | "enable" | "disable";
  createdAt: number; expiresAt: number; state: "queued" | "acknowledged" | "expired" | "revoked";
  result?: "completed" | "rejected"; resultCode?: string;
};
type PluginFixture = { id: string; version: string; catalogSha256: string; declaredCapabilities: readonly string[]; installedState?: string };
type StoredPluginPermission = { ownerUserId: string; deviceId: string; pluginId: string; version: string; catalogSha256: string; capabilities: string[] };
type RelayStore = {
  schema: "nooir-local-relay-store/1";
  sequence: number;
  records: Record<string, { revision: string; payload: Record<string, unknown> }>;
  receipts: Record<string, { digest: string; response: SyncResponse }>;
  files: Record<string, StoredFile>;
  grantRequests: Record<string, { digest: string; grantId: string }>;
  grants: Record<string, StoredGrant>;
  pluginActionRequests: Record<string, { digest: string; actionId: string }>;
  pluginActions: Record<string, StoredPluginAction>;
  pluginPermissions: Record<string, StoredPluginPermission>;
  revokedWebsiteUsers: string[];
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
  /** Explicit synthetic Website accounts for relay fixture tests; absent in ordinary sessions. */
  websiteSessions?: Readonly<Record<string, WebsiteSessionFixture>>;
  /** Production adapter: must verify the Website's real, unexpired same-origin session. */
  resolveWebsiteSession?: (req: IncomingMessage) => WebsiteSessionFixture | undefined | Promise<WebsiteSessionFixture | undefined>;
  /** Preverified inventory projections only. The relay does not verify signed catalog bytes; owner setup must use Folio Nooir's accepted verifier/trust anchor. */
  pluginInventory?: Readonly<Record<string, readonly PluginFixture[]>>;
  apiPrefix?: "/api/dev/v1" | "/api/v1";
};

type Challenge = { nonce: string; expiresAt: number };
type Session = { deviceId: string; expiresAt: number; capabilities: readonly DeviceCapabilityGrant[] };

const emptyStore = (): RelayStore => ({ schema: "nooir-local-relay-store/1", sequence: 0, records: {}, receipts: {}, files: {},
  grantRequests: {}, grants: {}, pluginActionRequests: {}, pluginActions: {}, pluginPermissions: {}, revokedWebsiteUsers: [] });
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
const plainRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const utf8Length = (value: string) => Buffer.byteLength(value, "utf8");
const validDeviceId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9._:-]{1,32}$/.test(value);
const validSha256 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const validGrantId = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
const validPath = (value: unknown): value is string => {
  if (typeof value !== "string" || utf8Length(value) < 1 || utf8Length(value) > 255 || !value.startsWith("/") ||
      value.startsWith("//") || /[\u0000-\u001f\u007f<>:\"|?*\\]/.test(value)) return false;
  const segments = value === "/" ? [] : value.slice(1).split("/");
  return segments.every((segment) => segment.length > 0 && segment !== "." && segment !== "..");
};
const validBookName = (value: unknown): value is string => typeof value === "string" && utf8Length(value) > 0 && utf8Length(value) <= 180 &&
  !/[\\/\u0000-\u001f\u007f<>:\"|?*]/.test(value) && value !== "." && value !== ".." && /\.(epub|txt|xtc|xtch|cbz)$/i.test(value);
const validVersion = (value: unknown): value is string => typeof value === "string" && utf8Length(value) > 0 && utf8Length(value) <= 20 && !/[\u0000-\u001f\u007f]/.test(value);
const validPluginId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(value);
const validCapability = (value: unknown): value is string => value === "ReaderMetadataRead" || value === "ReaderProgressEventsV1";
const exactKeys = (value: unknown, expected: readonly string[]): value is Record<string, unknown> => plainRecord(value) &&
  Object.keys(value).sort().join(",") === [...expected].sort().join(",");
async function websiteSessionFor(req: IncomingMessage, options: DevRelayOptions): Promise<{ token: string; session: WebsiteSessionFixture } | undefined> {
  if (options.resolveWebsiteSession) {
    let session: WebsiteSessionFixture | undefined;
    try { session = await options.resolveWebsiteSession(req); }
    catch { throw Object.assign(new Error("Website session authority is unavailable."), { status: 503 }); }
    if (!session || typeof session.userId !== "string" || session.userId.length < 1 || session.userId.length > 64 || /[\u0000-\u001f\u007f]/.test(session.userId) ||
        !Array.isArray(session.pairedDeviceIds) || session.pairedDeviceIds.length > 64 || session.pairedDeviceIds.some((deviceId) => !validDeviceId(deviceId)) ||
        new Set(session.pairedDeviceIds).size !== session.pairedDeviceIds.length) return undefined;
    return { token: "host-verified", session };
  }
  const cookie = req.headers.cookie;
  if (typeof cookie !== "string" || cookie.length > 4096) return undefined;
  const matches = cookie.split(";").map((part) => part.trim()).filter((part) => part.startsWith("nooir_dev_user="));
  if (matches.length !== 1) return undefined;
  const token = matches[0]!.slice("nooir_dev_user=".length);
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) return undefined;
  const session = options.websiteSessions?.[token];
  if (!session || typeof session.userId !== "string" || !session.userId.length || session.userId.length > 64 || !Array.isArray(session.pairedDeviceIds)) return undefined;
  return { token, session };
}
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

async function readBody(req: IncomingMessage, limit = MAX_BODY): Promise<unknown> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > limit) throw Object.assign(new Error(`Request exceeds the ${limit}-byte route limit.`), { status: 413 });
    chunks.push(bytes);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 }); }
}

function loadStore(raw: string): RelayStore {
  const value = JSON.parse(raw) as Partial<RelayStore>;
  const files = value.files ?? {};
  const grantRequests = value.grantRequests ?? {};
  const grants = value.grants ?? {};
  const pluginActionRequests = value.pluginActionRequests ?? {};
  const pluginActions = value.pluginActions ?? {};
  const pluginPermissions = value.pluginPermissions ?? {};
  const revokedWebsiteUsers = value.revokedWebsiteUsers ?? [];
  if (value.schema !== "nooir-local-relay-store/1" || !Number.isSafeInteger(value.sequence) || Number(value.sequence) < 0 || !value.records || !value.receipts ||
      !files || typeof files !== "object" || Array.isArray(files) || Object.keys(value.records).length > MAX_RECORDS ||
      Object.keys(value.receipts).length > MAX_RECEIPTS || Object.keys(files).length > MAX_FILES ||
      !plainRecord(grantRequests) || Object.keys(grantRequests).length > MAX_REQUEST_KEYS || !plainRecord(grants) || Object.keys(grants).length > MAX_GRANTS ||
      !plainRecord(pluginActionRequests) || Object.keys(pluginActionRequests).length > MAX_REQUEST_KEYS || !plainRecord(pluginActions) || Object.keys(pluginActions).length > MAX_ACTIONS ||
      !plainRecord(pluginPermissions) || Object.keys(pluginPermissions).length > MAX_ACTIONS || !Array.isArray(revokedWebsiteUsers) ||
      revokedWebsiteUsers.length > MAX_REQUEST_KEYS || revokedWebsiteUsers.some((user) => typeof user !== "string" || user.length < 1 || user.length > 64) ||
      new Set(revokedWebsiteUsers).size !== revokedWebsiteUsers.length) {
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
  for (const [id, grant] of Object.entries(grants)) {
    if (!validGrantId(id) || !plainRecord(grant) || grant.grantId !== id || !/^[a-f0-9]{32}$/.test(String(grant.requestId)) ||
        !validSha256(grant.requestDigest) || typeof grant.ownerUserId !== "string" || grant.ownerUserId.length > 64 ||
        !validDeviceId(grant.deviceId) || !validFileId(grant.fileId) || !["download_to_device", "upload_from_device"].includes(String(grant.operation)) ||
        !validPath(grant.path) || !validBookName(grant.filename) || typeof grant.overwrite !== "boolean" || !Number.isSafeInteger(grant.expiresAt) ||
        Number(grant.expiresAt) <= 0 || !Number.isSafeInteger(grant.bytes) || Number(grant.bytes) < 0 || Number(grant.bytes) > 0xffffffff ||
        !(grant.sha256 === "" || validSha256(grant.sha256)) || !["pending", "acknowledged", "expired", "revoked"].includes(String(grant.state)) ||
        (grant.uploadedReceipt !== undefined && (!plainRecord(grant.uploadedReceipt) || !Number.isSafeInteger(grant.uploadedReceipt.bytes) ||
          Number(grant.uploadedReceipt.bytes) < 1 || Number(grant.uploadedReceipt.bytes) > 0xffffffff || !validSha256(grant.uploadedReceipt.sha256)))) {
      throw new Error("Local relay grant record is invalid; it was left untouched.");
    }
  }
  for (const [id, action] of Object.entries(pluginActions)) {
    if (!validGrantId(id) || !plainRecord(action) || action.actionId !== id || !/^[a-f0-9]{32}$/.test(String(action.requestId)) ||
        !validSha256(action.requestDigest) || typeof action.ownerUserId !== "string" || action.ownerUserId.length > 64 || !validDeviceId(action.deviceId) ||
        !validPluginId(action.pluginId) || !validVersion(action.version) || !validSha256(action.catalogSha256) ||
        !["install", "update", "remove", "enable", "disable"].includes(String(action.action)) || !Number.isSafeInteger(action.createdAt) ||
        !Number.isSafeInteger(action.expiresAt) || !["queued", "acknowledged", "expired", "revoked"].includes(String(action.state)) ||
        (action.result !== undefined && !["completed", "rejected"].includes(String(action.result))) ||
        (action.resultCode !== undefined && (typeof action.resultCode !== "string" || !/^[a-z0-9-]{1,32}$/.test(action.resultCode)))) {
      throw new Error("Local relay plugin action record is invalid; it was left untouched.");
    }
  }
  for (const permission of Object.values(pluginPermissions)) {
    if (!plainRecord(permission) || typeof permission.ownerUserId !== "string" || permission.ownerUserId.length < 1 || permission.ownerUserId.length > 64 ||
        !validDeviceId(permission.deviceId) || !validPluginId(permission.pluginId) || !validVersion(permission.version) ||
        !validSha256(permission.catalogSha256) || !Array.isArray(permission.capabilities) || permission.capabilities.length > 2 ||
        permission.capabilities.some((capability) => !validCapability(capability)) || new Set(permission.capabilities).size !== permission.capabilities.length) {
      throw new Error("Local relay plugin permission record is invalid; it was left untouched.");
    }
  }
  for (const item of [...Object.values(grantRequests), ...Object.values(pluginActionRequests)]) {
    const requestId = plainRecord(item) ? ("grantId" in item ? item.grantId : item.actionId) : undefined;
    if (!plainRecord(item) || !validSha256(item.digest) || !validGrantId(requestId)) {
      throw new Error("Local relay request idempotency record is invalid; it was left untouched.");
    }
  }
  return { schema: "nooir-local-relay-store/1", sequence: Number(value.sequence), records: value.records, receipts: value.receipts, files,
    grantRequests, grants, pluginActionRequests, pluginActions, pluginPermissions, revokedWebsiteUsers };
}

export function createDevRelayMiddleware(options: DevRelayOptions) {
  const challenges = new Map<string, Challenge>();
  const sessions = new Map<string, Session>();
  const now = options.now ?? Date.now;
  const apiPrefix = options.apiPrefix ?? API;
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

  const siteUserForDevice = async (req: IncomingMessage, deviceId: unknown) => {
    const website = await websiteSessionFor(req, options);
    if (!website || !validDeviceId(deviceId) || !website.session.pairedDeviceIds.includes(deviceId)) return undefined;
    if ((await readStore()).revokedWebsiteUsers.includes(website.session.userId)) return undefined;
    return { userId: website.session.userId, deviceId };
  };
  const pluginEntry = (deviceId: string, pluginId: string, version?: string, catalogSha256?: string) => {
    const entry = options.pluginInventory?.[deviceId]?.find((item) => item.id === pluginId &&
      (version === undefined || item.version === version) && (catalogSha256 === undefined || item.catalogSha256 === catalogSha256));
    return entry && validPluginId(entry.id) && validVersion(entry.version) && validSha256(entry.catalogSha256) &&
      Array.isArray(entry.declaredCapabilities) && entry.declaredCapabilities.every(validCapability) &&
      new Set(entry.declaredCapabilities).size === entry.declaredCapabilities.length &&
      (entry.installedState === undefined || (typeof entry.installedState === "string" && entry.installedState.length <= 32 && !/[\u0000-\u001f\u007f]/.test(entry.installedState)))
      ? entry : undefined;
  };
  const grantEnvelope = (grant: StoredGrant) => ({ schema: "nooir.file-grant.v1", grantId: grant.grantId, deviceId: grant.deviceId,
    fileId: grant.fileId, operation: grant.operation, path: grant.path, filename: grant.filename, overwrite: grant.overwrite,
    expiresAt: grant.expiresAt, bytes: grant.bytes, sha256: grant.sha256 });
  const actionQueuedReceipt = (action: StoredPluginAction) => ({ schema: "nooir.plugin-action.v1", actionId: action.actionId,
    requestId: action.requestId, deviceId: action.deviceId, pluginId: action.pluginId, version: action.version,
    catalogSha256: action.catalogSha256, action: action.action, state: "queued" as const, expiresAt: action.expiresAt });

  return async (req: IncomingMessage, res: ServerResponse, next?: (error?: unknown) => void) => {
    const url = new URL(req.url ?? "/", "https://localhost");
    if (url.pathname !== apiPrefix && !url.pathname.startsWith(`${apiPrefix}/`)) { next?.(); return; }
    const origin = req.headers.origin;
    if ((origin !== options.expectedOrigin && !(origin === undefined && req.method === "GET")) || req.headers.host !== new URL(options.expectedOrigin).host) {
      json(res, 403, { error: "origin-denied" }); return;
    }
    res.setHeader("vary", "Origin");
    if (origin === options.expectedOrigin) res.setHeader("access-control-allow-origin", options.expectedOrigin);
    res.setHeader("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("access-control-allow-headers", "authorization, content-type, x-nooir-sha256");
    if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
    if (req.method === "POST" && !/^application\/(?:json|vnd\.nooir\.(?:sync\.v1|file-grant\.v1|plugin-actions\.v1)\+json)(?:;|$)/i.test(String(req.headers["content-type"] ?? ""))) {
      json(res, 415, { error: "json-required" }); return;
    }

    try {
      const path = url.pathname.slice(apiPrefix.length);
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
      if (req.method === "POST" && path === "/website/session/revoke") {
        const website = await websiteSessionFor(req, options);
        if (!website) { json(res, 401, { error: "website-session-required" }); return; }
        const raw = await readBody(req, MAX_ACK_JSON);
        if (!exactKeys(raw, ["schema"]) || raw.schema !== "nooir.website-session-revoke.v1") {
          json(res, 400, { error: "website-session-revoke-invalid" }); return;
        }
        await transact(async () => {
          const store = await readStore();
          if (store.revokedWebsiteUsers.includes(website.session.userId)) return;
          if (store.revokedWebsiteUsers.length >= MAX_REQUEST_KEYS) throw Object.assign(new Error("Website session revocation capacity is full."), { status: 507 });
          const grants = { ...store.grants }, pluginActions = { ...store.pluginActions }, pluginPermissions = { ...store.pluginPermissions };
          for (const [id, grant] of Object.entries(grants)) if (grant.ownerUserId === website.session.userId && grant.state === "pending") grants[id] = { ...grant, state: "revoked" };
          for (const [id, action] of Object.entries(pluginActions)) if (action.ownerUserId === website.session.userId && action.state === "queued") pluginActions[id] = { ...action, state: "revoked" };
          for (const [key, permission] of Object.entries(pluginPermissions)) if (permission.ownerUserId === website.session.userId) delete pluginPermissions[key];
          await persist({ ...store, revokedWebsiteUsers: [...store.revokedWebsiteUsers, website.session.userId], grants, pluginActions, pluginPermissions });
        });
        res.statusCode = 204; res.setHeader("cache-control", "no-store"); res.end(); return;
      }
      if (req.method === "POST" && path === "/file-grants") {
        const raw = await readBody(req, MAX_GRANT_JSON);
        if (!exactKeys(raw, ["schema", "requestId", "deviceId", "operation", "fileId", "path", "filename", "overwrite"]) ||
            raw.schema !== "nooir.file-grant.request.v1" || !/^[a-f0-9]{32}$/.test(String(raw.requestId)) || !validDeviceId(raw.deviceId) ||
            !["download_to_device", "upload_from_device"].includes(String(raw.operation)) || !validFileId(raw.fileId) || !validPath(raw.path) ||
            !validBookName(raw.filename) || typeof raw.overwrite !== "boolean") { json(res, 400, { error: "file-grant-request-invalid" }); return; }
        const site = await siteUserForDevice(req, raw.deviceId);
        if (!site) { json(res, 403, { error: "website-session-or-pairing-required" }); return; }
        const device = options.devices[site.deviceId];
        const operation = raw.operation as FileGrantOperation;
        const directionCapability = operation === "download_to_device" ? "files.read" : "files.write";
        if (!device.capabilities.some((capability) => capability.name === "files.grants" && capability.version === 1) ||
            !device.capabilities.some((capability) => capability.name === directionCapability && capability.version === 1)) {
          json(res, 403, { error: "file-grant-scope-denied" }); return;
        }
        const requestDigest = createHash("sha256").update(canonicalJson(raw)).digest("hex");
        const requestKey = tokenKey(`${site.userId}\u0000${site.deviceId}`, String(raw.requestId));
        const result = await transact(async () => {
          const store = await readStore();
          if (store.revokedWebsiteUsers.includes(site.userId)) throw Object.assign(new Error("Website account session is revoked."), { status: 403 });
          const prior = store.grantRequests[requestKey];
          if (prior) {
            if (prior.digest !== requestDigest) throw Object.assign(new Error("Grant request ID was reused with different fields."), { status: 409 });
            const existing = store.grants[prior.grantId];
            if (!existing) throw new Error("Persisted grant idempotency record is broken.");
            return { grant: existing, replayed: true };
          }
          if (Object.keys(store.grants).length >= MAX_GRANTS || Object.keys(store.grantRequests).length >= MAX_REQUEST_KEYS) {
            throw Object.assign(new Error("Development file-grant queue is full."), { status: 507 });
          }
          let bytes = 0, sha256 = "";
          if (operation === "download_to_device") {
            const stored = store.files[String(raw.fileId)];
            const seeded = options.files?.[String(raw.fileId)];
            const source = stored ?? (seeded ? encodeFile(seeded.name, seeded.bytes) : undefined);
            if (!source) throw Object.assign(new Error("Download file is missing."), { status: 404 });
            bytes = source.bytes; sha256 = source.sha256;
          } else if (!options.uploadIds?.has(String(raw.fileId))) {
            throw Object.assign(new Error("Upload file ID was not issued by this development fixture."), { status: 400 });
          }
          const grant: StoredGrant = { grantId: randomBytes(16).toString("hex"), requestId: String(raw.requestId), requestDigest,
            ownerUserId: site.userId, deviceId: site.deviceId, fileId: String(raw.fileId), operation, path: String(raw.path),
            filename: String(raw.filename), overwrite: raw.overwrite as boolean, expiresAt: now() + MAX_GRANT_LIFETIME, bytes, sha256, state: "pending" };
          const next: RelayStore = { ...store, grantRequests: { ...store.grantRequests, [requestKey]: { digest: requestDigest, grantId: grant.grantId } },
            grants: { ...store.grants, [grant.grantId]: grant } };
          await persist(next);
          return { grant, replayed: false };
        });
        if (result.replayed) res.setHeader("x-nooir-replayed", "true");
        json(res, result.replayed ? 200 : 201, grantEnvelope(result.grant)); return;
      }
      if (req.method === "GET" && path === "/plugins") {
        const deviceId = url.searchParams.get("deviceId");
        const site = await siteUserForDevice(req, deviceId);
        if (!site) { json(res, 403, { error: "website-session-or-pairing-required" }); return; }
        const entries = options.pluginInventory?.[site.deviceId] ?? [];
        if (entries.length > 8 || entries.some((entry) => !pluginEntry(site.deviceId, entry.id, entry.version, entry.catalogSha256))) {
          json(res, 503, { error: "verified-plugin-inventory-unavailable" }); return;
        }
        json(res, 200, { schema: "nooir.plugin-inventory.v1", deviceId: site.deviceId,
          entries: entries.map((entry) => ({ id: entry.id, version: entry.version, catalogSha256: entry.catalogSha256,
            declaredCapabilities: [...entry.declaredCapabilities], installedState: entry.installedState ?? "unknown" })) }); return;
      }
      if (req.method === "GET" && path === "/plugins/permissions" && url.searchParams.has("deviceId")) {
        const expectedQuery = ["deviceId", "pluginId", "version", "catalogSha256"];
        if ([...url.searchParams.keys()].some((key) => !expectedQuery.includes(key)) ||
            expectedQuery.some((key) => url.searchParams.getAll(key).length !== 1)) {
          json(res, 400, { error: "plugin-permission-query-invalid" }); return;
        }
        const deviceId = url.searchParams.get("deviceId"), pluginId = url.searchParams.get("pluginId");
        const version = url.searchParams.get("version"), catalogSha256 = url.searchParams.get("catalogSha256");
        if (!validDeviceId(deviceId) || !validPluginId(pluginId) || !validVersion(version) || !validSha256(catalogSha256)) {
          json(res, 400, { error: "plugin-permission-query-invalid" }); return;
        }
        const site = await siteUserForDevice(req, deviceId);
        if (!site) { json(res, 403, { error: "website-session-or-pairing-required" }); return; }
        const entry = pluginEntry(site.deviceId, pluginId, version, catalogSha256);
        if (!entry) { json(res, 409, { error: "plugin-inventory-digest-mismatch" }); return; }
        const store = await readStore();
        const stored = store.pluginPermissions[recordKey(site.deviceId, pluginId)];
        const owned = stored?.ownerUserId === site.userId && stored.version === version && stored.catalogSha256 === catalogSha256;
        const capabilities = owned ? stored.capabilities.filter((capability) => entry.declaredCapabilities.includes(capability)) : [];
        json(res, 200, { schema: "nooir.plugin-permission.v1", deviceId: site.deviceId, pluginId, version, catalogSha256, capabilities },
          "application/vnd.nooir.plugin-permission.v1+json"); return;
      }
      if (req.method === "PUT" && path === "/plugins/permissions") {
        if (!/^application\/json(?:;|$)/i.test(String(req.headers["content-type"] ?? ""))) { json(res, 415, { error: "json-required" }); return; }
        const raw = await readBody(req, MAX_ACTION_JSON);
        if (!exactKeys(raw, ["schema", "deviceId", "pluginId", "version", "catalogSha256", "capabilities"]) ||
            raw.schema !== "nooir.plugin-permission.v1" || !validDeviceId(raw.deviceId) || !validPluginId(raw.pluginId) || !validVersion(raw.version) ||
            !validSha256(raw.catalogSha256) || !Array.isArray(raw.capabilities) || raw.capabilities.length > 2 ||
            raw.capabilities.some((capability) => !validCapability(capability)) || new Set(raw.capabilities).size !== raw.capabilities.length) {
          json(res, 400, { error: "plugin-permission-invalid" }); return;
        }
        const permissionDeviceId = raw.deviceId as string, permissionPluginId = raw.pluginId as string;
        const permissionVersion = raw.version as string, permissionCatalogSha256 = raw.catalogSha256 as string;
        const permissionCapabilities = raw.capabilities as string[];
        const site = await siteUserForDevice(req, permissionDeviceId);
        if (!site) { json(res, 403, { error: "website-session-or-pairing-required" }); return; }
        const entry = pluginEntry(site.deviceId, permissionPluginId, permissionVersion, permissionCatalogSha256);
        if (!entry || permissionCapabilities.some((capability) => !entry.declaredCapabilities.includes(capability))) {
          json(res, 409, { error: "plugin-inventory-or-capability-mismatch" }); return;
        }
        const permissionKey = recordKey(site.deviceId, permissionPluginId);
        await transact(async () => {
          const store = await readStore();
          if (store.revokedWebsiteUsers.includes(site.userId)) throw Object.assign(new Error("Website account session is revoked."), { status: 403 });
          const pluginPermissions = { ...store.pluginPermissions };
          if (permissionCapabilities.length === 0) delete pluginPermissions[permissionKey];
          else pluginPermissions[permissionKey] = { ownerUserId: site.userId, deviceId: site.deviceId, pluginId: permissionPluginId, version: permissionVersion,
            catalogSha256: permissionCatalogSha256, capabilities: [...permissionCapabilities] };
          await persist({ ...store, pluginPermissions });
        });
        res.statusCode = 204; res.setHeader("cache-control", "no-store"); res.end(); return;
      }
      if (req.method === "POST" && path === "/plugins/actions") {
        const raw = await readBody(req, MAX_ACTION_JSON);
        if (!exactKeys(raw, ["schema", "requestId", "deviceId", "pluginId", "version", "catalogSha256", "action"]) ||
            raw.schema !== "nooir.plugin-action.request.v1" || !/^[a-f0-9]{32}$/.test(String(raw.requestId)) || !validDeviceId(raw.deviceId) ||
            !validPluginId(raw.pluginId) || !validVersion(raw.version) || !validSha256(raw.catalogSha256) ||
            !["install", "update", "remove", "enable", "disable"].includes(String(raw.action))) { json(res, 400, { error: "plugin-action-invalid" }); return; }
        const site = await siteUserForDevice(req, raw.deviceId);
        if (!site) { json(res, 403, { error: "website-session-or-pairing-required" }); return; }
        if (!options.devices[site.deviceId].capabilities.some((capability) => capability.name === "plugins.actions" && capability.version === 1)) {
          json(res, 403, { error: "plugin-action-scope-denied" }); return;
        }
        if (!pluginEntry(site.deviceId, raw.pluginId, raw.version, raw.catalogSha256)) { json(res, 409, { error: "plugin-inventory-digest-mismatch" }); return; }
        const requestDigest = createHash("sha256").update(canonicalJson(raw)).digest("hex");
        const requestKey = tokenKey(`${site.userId}\u0000${site.deviceId}`, String(raw.requestId));
        const result = await transact(async () => {
          const store = await readStore();
          if (store.revokedWebsiteUsers.includes(site.userId)) throw Object.assign(new Error("Website account session is revoked."), { status: 403 });
          const prior = store.pluginActionRequests[requestKey];
          if (prior) {
            if (prior.digest !== requestDigest) throw Object.assign(new Error("Plugin action request ID was reused with different content."), { status: 409 });
            const existing = store.pluginActions[prior.actionId];
            if (!existing) throw new Error("Persisted Plugin Hub idempotency record is broken.");
            return { action: existing, replayed: true };
          }
          if (Object.keys(store.pluginActions).length >= MAX_ACTIONS || Object.keys(store.pluginActionRequests).length >= MAX_REQUEST_KEYS) {
            throw Object.assign(new Error("Development Plugin Hub queue is full."), { status: 507 });
          }
          const action: StoredPluginAction = { actionId: randomBytes(16).toString("hex"), requestId: String(raw.requestId), requestDigest,
            ownerUserId: site.userId, deviceId: site.deviceId, pluginId: String(raw.pluginId), version: String(raw.version),
            catalogSha256: String(raw.catalogSha256), action: raw.action as StoredPluginAction["action"],
            createdAt: now(), expiresAt: now() + MAX_ACTION_LIFETIME, state: "queued" };
          await persist({ ...store, pluginActionRequests: { ...store.pluginActionRequests, [requestKey]: { digest: requestDigest, actionId: action.actionId } },
            pluginActions: { ...store.pluginActions, [action.actionId]: action } });
          return { action, replayed: false };
        });
        if (result.replayed) res.setHeader("x-nooir-replayed", "true");
        json(res, result.replayed ? 200 : 201, actionQueuedReceipt(result.action)); return;
      }
      const actionStatus = /^\/plugins\/actions\/([a-f0-9]{32})$/.exec(path);
      if (req.method === "GET" && actionStatus) {
        const stored = (await readStore()).pluginActions[actionStatus[1]!];
        const initialSite = stored && await siteUserForDevice(req, stored.deviceId);
        if (!stored || !initialSite || stored.ownerUserId !== initialSite.userId) { json(res, 404, { error: "plugin-action-missing" }); return; }
        const action = await transact(async () => {
          const store = await readStore();
          const current = store.pluginActions[actionStatus[1]!];
          if (store.revokedWebsiteUsers.includes(initialSite.userId) || !current || current.ownerUserId !== initialSite.userId) return undefined;
          if (current.state !== "queued") return current;
          if (current.expiresAt > now() && pluginEntry(current.deviceId, current.pluginId, current.version, current.catalogSha256)) return current;
          const state = current.expiresAt <= now() ? "expired" as const : "revoked" as const;
          const changed = { ...current, state };
          await persist({ ...store, pluginActions: { ...store.pluginActions, [current.actionId]: changed } });
          return changed;
        });
        if (!action) { json(res, 404, { error: "plugin-action-missing" }); return; }
        json(res, 200, { schema: "nooir.plugin-action.v1", actionId: action.actionId, requestId: action.requestId, deviceId: action.deviceId,
          pluginId: action.pluginId, version: action.version, catalogSha256: action.catalogSha256, action: action.action,
          state: action.state, expiresAt: action.expiresAt, ...(action.result ? { result: action.result, resultCode: action.resultCode } : {}) }); return;
      }
      const auth = typeof req.headers.authorization === "string" ? /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(req.headers.authorization) : null;
      const token = auth?.[1], session = token ? sessions.get(token) : undefined;
      if (!session || session.expiresAt <= now()) { if (token) sessions.delete(token); json(res, 401, { error: "session-required" }); return; }
      const hasCapability = (name: string) => session.capabilities.some((grant) => grant.name === name && grant.version === 1);
      if (req.method === "GET" && path === "/plugins/permissions") {
        if (!hasCapability("plugins.actions")) { json(res, 403, { error: "plugin-action-scope-denied" }); return; }
        const expectedQuery = ["pluginId", "version", "catalogSha256"];
        if ([...url.searchParams.keys()].some((key) => !expectedQuery.includes(key)) ||
            expectedQuery.some((key) => url.searchParams.getAll(key).length !== 1)) {
          json(res, 400, { error: "plugin-permission-query-invalid" }); return;
        }
        const pluginId = url.searchParams.get("pluginId"), version = url.searchParams.get("version");
        const catalogSha256 = url.searchParams.get("catalogSha256");
        if (!validPluginId(pluginId) || !validVersion(version) || !validSha256(catalogSha256)) {
          json(res, 400, { error: "plugin-permission-query-invalid" }); return;
        }
        if (!pluginEntry(session.deviceId, pluginId, version, catalogSha256)) {
          json(res, 409, { error: "plugin-inventory-digest-mismatch" }); return;
        }
        const store = await readStore();
        const permission = store.pluginPermissions[recordKey(session.deviceId, pluginId)];
        const matches = permission && permission.deviceId === session.deviceId && permission.pluginId === pluginId &&
          permission.version === version && permission.catalogSha256 === catalogSha256 &&
          !store.revokedWebsiteUsers.includes(permission.ownerUserId);
        const body = { schema: "nooir.plugin-permission.v1", deviceId: session.deviceId, pluginId, version, catalogSha256,
          capabilities: matches ? [...permission.capabilities] : [] };
        json(res, 200, body, "application/vnd.nooir.plugin-permission.v1+json"); return;
      }
      if (req.method === "GET" && path === "/file-grants/pending") {
        if (!hasCapability("files.grants") || (!hasCapability("files.read") && !hasCapability("files.write"))) { json(res, 403, { error: "file-grant-scope-denied" }); return; }
        const grants = await transact(async () => {
          const store = await readStore();
          let changed = false;
          const nextGrants = { ...store.grants };
          for (const [id, grant] of Object.entries(nextGrants)) if (grant.deviceId === session.deviceId && grant.state === "pending" && grant.expiresAt <= now()) {
            nextGrants[id] = { ...grant, state: "expired" }; changed = true;
          }
          if (changed) await persist({ ...store, grants: nextGrants });
          return Object.values(nextGrants).filter((grant) => grant.deviceId === session.deviceId && grant.state === "pending" &&
            grant.expiresAt > now() && (grant.operation === "download_to_device" ? hasCapability("files.read") : hasCapability("files.write")))
            .sort((a, b) => a.expiresAt - b.expiresAt || a.grantId.localeCompare(b.grantId)).slice(0, MAX_GRANT_QUEUE);
        });
        const body = { schema: "nooir.file-grants.v1", grants: grants.map((grant) => ({ grantId: grant.grantId, deviceId: grant.deviceId,
          fileId: grant.fileId, operation: grant.operation, path: grant.path, filename: grant.filename, overwrite: grant.overwrite,
          expiresAt: grant.expiresAt, bytes: String(grant.bytes), sha256: grant.sha256 })) };
        if (Buffer.byteLength(JSON.stringify(body)) > 8192) { json(res, 507, { error: "file-grant-response-capacity" }); return; }
        json(res, 200, body, "application/vnd.nooir.file-grants.v1+json"); return;
      }
      const grantAck = /^\/file-grants\/([a-f0-9]{32})\/ack$/.exec(path);
      if (req.method === "POST" && grantAck) {
        if (!hasCapability("files.grants")) { json(res, 403, { error: "file-grant-scope-denied" }); return; }
        const raw = await readBody(req, MAX_ACK_JSON);
        if (!exactKeys(raw, ["schema", "grantId", "result", "resultCode"]) || raw.schema !== "nooir.file-grant-ack.v1" ||
            raw.grantId !== grantAck[1] || raw.result !== "completed" || raw.resultCode !== "ok") { json(res, 400, { error: "file-grant-ack-invalid" }); return; }
        const result = await transact(async () => {
          const store = await readStore();
          const grant = store.grants[grantAck[1]!];
          if (!grant || grant.deviceId !== session.deviceId) return { status: 404 as const, body: { error: "file-grant-missing" } };
          if (grant.state === "acknowledged") return { status: 200 as const, replayed: true, body: { schema: "nooir.file-grant-ack.v1", grantId: grant.grantId, state: "acknowledged" } };
          if (grant.state !== "pending" || grant.expiresAt <= now()) {
            if (grant.state === "pending") await persist({ ...store, grants: { ...store.grants, [grant.grantId]: { ...grant, state: "expired" } } });
            return { status: 409 as const, body: { error: grant.state === "revoked" ? "file-grant-revoked" : "file-grant-not-pending" } };
          }
          if (grant.operation === "upload_from_device" && (!grant.uploadedReceipt || store.files[grant.fileId]?.bytes !== grant.uploadedReceipt.bytes ||
              store.files[grant.fileId]?.sha256 !== grant.uploadedReceipt.sha256)) {
            return { status: 409 as const, body: { error: "verified-file-receipt-required" } };
          }
          const acknowledged = { ...grant, state: "acknowledged" as const };
          await persist({ ...store, grants: { ...store.grants, [grant.grantId]: acknowledged } });
          return { status: 200 as const, replayed: false, body: { schema: "nooir.file-grant-ack.v1", grantId: grant.grantId, state: "acknowledged" } };
        });
        if (result.status === 200 && result.replayed) res.setHeader("x-nooir-replayed", "true");
        json(res, result.status, result.body, "application/vnd.nooir.file-grants.v1+json"); return;
      }
      if (req.method === "GET" && path === "/plugins/actions/pending") {
        if (!hasCapability("plugins.actions")) { json(res, 403, { error: "plugin-action-scope-denied" }); return; }
        const actions = await transact(async () => {
          const store = await readStore(); let changed = false;
          const nextActions = { ...store.pluginActions };
          for (const [id, action] of Object.entries(nextActions)) if (action.deviceId === session.deviceId && action.state === "queued") {
            if (action.expiresAt <= now()) { nextActions[id] = { ...action, state: "expired" }; changed = true; }
            else if (!pluginEntry(action.deviceId, action.pluginId, action.version, action.catalogSha256)) { nextActions[id] = { ...action, state: "revoked" }; changed = true; }
          }
          if (changed) await persist({ ...store, pluginActions: nextActions });
          return Object.values(nextActions).filter((action) => action.deviceId === session.deviceId && action.state === "queued")
            .sort((a, b) => a.createdAt - b.createdAt || a.actionId.localeCompare(b.actionId)).slice(0, MAX_GRANT_QUEUE);
        });
        const body = { schema: "nooir.plugin-actions.v1", actions: actions.map((action) => ({ actionId: action.actionId, requestId: action.requestId,
          deviceId: action.deviceId, pluginId: action.pluginId, version: action.version, catalogSha256: action.catalogSha256,
          action: action.action, state: "queued" as const, expiresAt: action.expiresAt })) };
        if (Buffer.byteLength(JSON.stringify(body)) > 8192) { json(res, 507, { error: "plugin-action-response-capacity" }); return; }
        json(res, 200, body, "application/vnd.nooir.plugin-actions.v1+json"); return;
      }
      const pluginAck = /^\/plugins\/actions\/([a-f0-9]{32})\/ack$/.exec(path);
      if (req.method === "POST" && pluginAck) {
        if (!hasCapability("plugins.actions")) { json(res, 403, { error: "plugin-action-scope-denied" }); return; }
        const raw = await readBody(req, MAX_ACK_JSON);
        if (!exactKeys(raw, ["schema", "actionId", "deviceId", "result", "resultCode"]) || raw.schema !== "nooir.plugin-action-ack.v1" ||
            raw.actionId !== pluginAck[1] || raw.deviceId !== session.deviceId || !["completed", "rejected"].includes(String(raw.result)) ||
            typeof raw.resultCode !== "string" || !/^[a-z0-9-]{1,32}$/.test(raw.resultCode)) { json(res, 400, { error: "plugin-action-ack-invalid" }); return; }
        const result = await transact(async () => {
          const store = await readStore(); const action = store.pluginActions[pluginAck[1]!];
          if (!action || action.deviceId !== session.deviceId) return { status: 404 as const, body: { error: "plugin-action-missing" } };
          if (action.state === "acknowledged") {
            if (action.result !== raw.result || action.resultCode !== raw.resultCode) return { status: 409 as const, body: { error: "plugin-action-ack-conflict" } };
            return { status: 200 as const, replayed: true, body: { schema: "nooir.plugin-action-ack.v1", actionId: action.actionId, state: "acknowledged" } };
          }
          if (action.state === "queued" && !pluginEntry(action.deviceId, action.pluginId, action.version, action.catalogSha256)) {
            await persist({ ...store, pluginActions: { ...store.pluginActions, [action.actionId]: { ...action, state: "revoked" } } });
            return { status: 409 as const, body: { error: "plugin-action-revoked" } };
          }
          if (action.state !== "queued" || action.expiresAt <= now()) {
            if (action.state === "queued") await persist({ ...store, pluginActions: { ...store.pluginActions, [action.actionId]: { ...action, state: "expired" } } });
            return { status: 409 as const, body: { error: action.state === "revoked" ? "plugin-action-revoked" : "plugin-action-not-queued" } };
          }
          const acknowledged = { ...action, state: "acknowledged" as const, result: raw.result as "completed" | "rejected", resultCode: raw.resultCode as string };
          await persist({ ...store, pluginActions: { ...store.pluginActions, [action.actionId]: acknowledged } });
          return { status: 200 as const, replayed: false, body: { schema: "nooir.plugin-action-ack.v1", actionId: action.actionId, state: "acknowledged" } };
        });
        if (result.status === 200 && result.replayed) res.setHeader("x-nooir-replayed", "true");
        json(res, result.status, result.body, "application/vnd.nooir.plugin-actions.v1+json"); return;
      }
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
            const grants = { ...store.grants };
            let changed = false;
            for (const [id, grant] of Object.entries(grants)) if (grant.deviceId === session.deviceId && grant.fileId === fileId &&
                grant.operation === "upload_from_device" && grant.state === "pending" && grant.expiresAt > now()) {
              grants[id] = { ...grant, uploadedReceipt: { bytes: prior.bytes, sha256: prior.sha256 } }; changed = true;
            }
            if (changed) await persist({ ...store, grants });
            return { file: prior, replayed: true };
          }
          if (Object.keys(store.files).length >= MAX_FILES) throw Object.assign(new Error("Development file capacity is full."), { status: 507 });
          const file = encodeFile(fileId, bytes);
          const grants = { ...store.grants };
          for (const [id, grant] of Object.entries(grants)) if (grant.deviceId === session.deviceId && grant.fileId === fileId &&
              grant.operation === "upload_from_device" && grant.state === "pending" && grant.expiresAt > now()) {
            grants[id] = { ...grant, uploadedReceipt: { bytes: file.bytes, sha256: file.sha256 } };
          }
          const next: RelayStore = { ...store, files: { ...store.files, [fileId]: file }, grants };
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
        await transact(async () => {
          const store = await readStore();
          const grants = { ...store.grants }, pluginActions = { ...store.pluginActions }, pluginPermissions = { ...store.pluginPermissions };
          for (const [id, grant] of Object.entries(grants)) if (grant.deviceId === session.deviceId && grant.state === "pending") grants[id] = { ...grant, state: "revoked" };
          for (const [id, action] of Object.entries(pluginActions)) if (action.deviceId === session.deviceId && action.state === "queued") pluginActions[id] = { ...action, state: "revoked" };
          for (const [key, permission] of Object.entries(pluginPermissions)) if (permission.deviceId === session.deviceId) delete pluginPermissions[key];
          await persist({ ...store, grants, pluginActions, pluginPermissions });
        });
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
          const next: RelayStore = { ...store, sequence, records, receipts: { ...store.receipts, [key]: { digest, response } } };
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

export type OwnerRelayOptions = Omit<DevRelayOptions, "apiPrefix" | "websiteSessions"> & {
  resolveWebsiteSession: NonNullable<DevRelayOptions["resolveWebsiteSession"]>;
  pluginInventory: NonNullable<DevRelayOptions["pluginInventory"]>;
};

/** Same-origin /api/v1 relay adapter. The caller supplies real session and verified inventory providers. */
export function createOwnerRelayMiddleware(options: OwnerRelayOptions) {
  const origin = new URL(options.expectedOrigin);
  if (origin.protocol !== "https:" || origin.origin !== options.expectedOrigin || origin.username || origin.password || origin.pathname !== "/" ||
      origin.search || origin.hash || !options.storagePath || !Object.keys(options.devices).length ||
      typeof options.resolveWebsiteSession !== "function" || !options.pluginInventory) {
    throw new Error("Owner relay requires an exact HTTPS origin, durable storage, enrolled device keys, a Website session verifier, and verified Plugin Hub inventory.");
  }
  for (const [deviceId, device] of Object.entries(options.devices)) {
    if (!validDeviceId(deviceId) || !exactKeys(device.identity, ["deviceId", "family", "model", "boardRevision", "firmwareVersion", "buildId"]) ||
        device.identity.deviceId !== deviceId || Object.entries(device.identity).some(([field, value]) =>
          field !== "deviceId" && (typeof value !== "string" || value.length < 1 || value.length > 96 || /[\u0000-\u001f\u007f]/.test(value))) ||
        typeof device.publicKeyPem !== "string" ||
        !Array.isArray(device.capabilities) || device.capabilities.length > 16 ||
        device.capabilities.some((capability) => !plainRecord(capability) || typeof capability.name !== "string" ||
          !/^[a-z][a-z0-9.]{1,31}$/.test(capability.name) || capability.version !== 1) ||
        new Set(device.capabilities.map((capability) => capability.name)).size !== device.capabilities.length) {
      throw new Error("Owner relay device registry contains an invalid identity, key or capability set.");
    }
    try {
      const key = createPublicKey(device.publicKeyPem);
      if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1") throw new Error("unsupported device key");
    } catch { throw new Error("Owner relay device registry must contain valid P-256 public keys."); }
  }
  for (const [deviceId, entries] of Object.entries(options.pluginInventory)) {
    if (!validDeviceId(deviceId) || !options.devices[deviceId] || !Array.isArray(entries) || entries.length > 8 || entries.some((entry: PluginFixture) =>
      !validPluginId(entry.id) || !validVersion(entry.version) || !validSha256(entry.catalogSha256) || !Array.isArray(entry.declaredCapabilities) ||
      entry.declaredCapabilities.length > 16 || entry.declaredCapabilities.some((capability) => !validCapability(capability)) ||
      new Set(entry.declaredCapabilities).size !== entry.declaredCapabilities.length ||
      (entry.installedState !== undefined && (typeof entry.installedState !== "string" || entry.installedState.length > 32 || /[\u0000-\u001f\u007f]/.test(entry.installedState)))) ||
        new Set(entries.map((entry: PluginFixture) => entry.id)).size !== entries.length) {
      throw new Error("Owner relay requires a verified, bounded Plugin Hub inventory projection for each configured device.");
    }
  }
  return createDevRelayMiddleware({ ...options, apiPrefix: "/api/v1" });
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


