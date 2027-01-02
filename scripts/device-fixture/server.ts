import { createServer as createHttpsServer } from "node:https";
import { spawnSync } from "node:child_process";
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, randomUUID, sign, verify as verifySignature, type KeyObject } from "node:crypto";
import { mkdir, mkdtemp, open, readFile, rename, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { canonicalJson, parseJsonNoDuplicateKeys } from "../../src/devices/canonicalJson.ts";
import { parseSyncV1RequestBody, type SyncV1SnapshotChange } from "../../src/devices/syncV1Protocol.ts";

const MAX_BODY = 256 * 1024;
const MAX_FILE_BYTES = 1024 * 1024; // fixture-only bound; firmware contract is device/route bounded.
const MAX_STORE = 4 * 1024 * 1024;
const SESSION_MS = 10 * 60_000;
const CHALLENGE_MS = 30_000;
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

type StoredV1Entity = { revision: string; payload: Record<string, unknown>; entity: string; mutation: string };
type SyncV1State = { cursor: string; entities: Record<string, StoredV1Entity>; receipts: Record<string, { digest: string; response: unknown }>;
  operations: Record<string, { digest: string; result: Record<string, unknown> }>; events: SyncV1SnapshotChange[] };
type State = { schema: 1; syncV1: SyncV1State; files?: Record<string, { sha256: string; bytes: number; base64: string }> };

function emptySyncV1(): SyncV1State { return { cursor: "0", entities: {}, receipts: {}, operations: {}, events: [] }; }
function emptyState(): State { return { schema: 1, syncV1: emptySyncV1(), files: {} }; }

function validState(value: unknown): value is State {
  if (!record(value) || value.schema !== 1 || !("syncV1" in value)) return false;
  const syncV1 = value.syncV1;
  const syncV1EntityValid = (item: unknown) => record(item) && text(item.revision, 20) && record(item.payload) &&
    ((item.entity === undefined && item.mutation === undefined) ||
      (typeof item.entity === "string" && ["progress", "annotation", "folder", "reading_session"].includes(item.entity) &&
       typeof item.mutation === "string" && ["upsert", "tombstone", "append"].includes(item.mutation)));
  const operationValid = (item: unknown) => record(item) && /^[a-f0-9]{64}$/.test(String(item.digest)) && record(item.result);
  const eventValid = (item: unknown) => record(item) && /^(0|[1-9]\d{0,19})$/.test(String(item.sequence)) && text(item.entity, 32) &&
    text(item.mutation, 16) && text(item.entityId, 64) && /^(0|[1-9]\d{0,19})$/.test(String(item.entityRevision)) &&
    record(item.payload) && /^[a-f0-9]{64}$/.test(String(item.payloadSha256));
  const files = value.files === undefined || (record(value.files) && Object.keys(value.files).length <= 256 && Object.entries(value.files).every(([id, file]) =>
    /^[A-Za-z0-9_-]{1,64}$/.test(id) && record(file) && Number.isSafeInteger(file.bytes) && Number(file.bytes) > 0 && Number(file.bytes) <= MAX_FILE_BYTES &&
    /^[a-f0-9]{64}$/.test(String(file.sha256)) && typeof file.base64 === "string" && Buffer.from(file.base64, "base64").length === Number(file.bytes)));
  return files && record(syncV1) && /^(0|[1-9]\d{0,19})$/.test(String(syncV1.cursor)) && record(syncV1.entities) && record(syncV1.receipts) &&
    Object.keys(syncV1.entities).length <= 10_000 && Object.keys(syncV1.receipts).length <= 2_000 &&
    Object.entries(syncV1.entities).every(([key, item]) => text(key, 512) && syncV1EntityValid(item)) &&
    Object.entries(syncV1.receipts).every(([key, item]) => /^[a-f0-9]{32}$/.test(key) && record(item) && /^[a-f0-9]{64}$/.test(String(item.digest)) && "response" in item) &&
    (syncV1.operations === undefined || (record(syncV1.operations) && Object.keys(syncV1.operations).length <= 20_000 && Object.entries(syncV1.operations).every(([key, item]) => /^[a-f0-9]{32}$/.test(key) && operationValid(item)))) &&
            (syncV1.events === undefined || (Array.isArray(syncV1.events) && syncV1.events.length <= 10_000 && syncV1.events.every(eventValid)));
}

async function atomicWrite(path: string, contents: string): Promise<void> {
  if (Buffer.byteLength(contents) > MAX_STORE) throw new Error("Development Sync fixture reached its bounded journal size.");
  const temporary = `${path}.${randomUUID()}.tmp`;
  const file = await open(temporary, "wx", 0o600);
  try { await file.writeFile(contents); await file.sync(); } finally { await file.close(); }
  await rename(temporary, path);
  const directory = await open(dirname(path), "r");
  try { await directory.sync(); } finally { await directory.close(); }
}

async function createCertificates(directory: string): Promise<{ key: Buffer; cert: Buffer }> {
  const keyPath = join(directory, "server-key.pem");
  const certPath = join(directory, "server-cert.pem");
  const result = spawnSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-keyout", keyPath,
    "-out", certPath, "-days", "1", "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1,DNS:localhost",
    "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,digitalSignature,keyCertSign,cRLSign"], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`Could not generate the ephemeral loopback TLS certificate: ${result.stderr}`);
  return { key: await readFile(keyPath), cert: await readFile(certPath) };
}

export async function startDevelopmentFixture(options: { origin: string; port?: number; statePath?: string } ) {
  const originUrl = new URL(options.origin);
  const expectedOrigin = originUrl.origin;
  if (expectedOrigin !== options.origin || originUrl.protocol !== "https:" || originUrl.username || originUrl.password || originUrl.pathname !== "/" || originUrl.search || originUrl.hash) {
    throw new Error("Fixture CORS origin must be an exact HTTPS origin configured by the developer.");
  }
  const directory = await mkdtemp(join(tmpdir(), "nooir-device-fixture-"));
  const statePath = options.statePath ?? join(directory, "sync-journal.json");
  await mkdir(dirname(statePath), { recursive: true, mode: 0o700 });
  const tls = await createCertificates(directory);
  const identityKeyPath = `${statePath}.fixture-p256.pem`;
  let identityPrivateKey: KeyObject;
  try {
    identityPrivateKey = createPrivateKey(await readFile(identityKeyPath));
    if (identityPrivateKey.asymmetricKeyType !== "ec" || identityPrivateKey.asymmetricKeyDetails?.namedCurve !== "prime256v1") throw new Error("Saved development identity key is not P-256.");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    identityPrivateKey = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey;
    const keyFile = await open(identityKeyPath, "wx", 0o600);
    try { await keyFile.writeFile(identityPrivateKey.export({ type: "pkcs8", format: "pem" })); await keyFile.sync(); } finally { await keyFile.close(); }
  }
  const identityPublicKey = createPublicKey(identityPrivateKey);
  const publicSpki = identityPublicKey.export({ type: "spki", format: "der" }).toString("base64");
  const keyId = createHash("sha256").update(Buffer.from(publicSpki, "base64")).digest("hex");
  const deviceId = `fixture-${createHash("sha256").update(resolve(statePath)).digest("hex").slice(0, 24)}`;
  let state = emptyState();
  try {
    const saved = parseJsonNoDuplicateKeys(await readFile(statePath, "utf8"));
    if (!validState(saved)) throw new Error("Development Sync journal is malformed or outside its bounds.");
    state = { schema: 1, syncV1: { ...emptySyncV1(), ...saved.syncV1 }, files: saved.files ?? {} };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") { await rm(directory, { recursive: true, force: true }); throw error; }
  }
  const challenges = new Map<string, { nonce: string; expiresAt: number; used: boolean }>();
  const sessions = new Map<string, { expiresAt: number; capabilities: Set<string> }>();
  const identity = { deviceId, family: "folio-nooir", model: "X4 fixture", boardRevision: "simulated", firmwareVersion: "1.6.8-dev-fixture", buildId: "loopback-only" };
  const capabilities = [
    { name: "device.identity.read", version: 1 },
    { name: "sync.pull", version: 1, maxPageSize: 16 },
    { name: "sync.push", version: 1, maxBytes: 64 * 1024 },
    { name: "files.read", version: 1, maxBytes: MAX_FILE_BYTES },
    { name: "files.write", version: 1, maxBytes: MAX_FILE_BYTES },
  ];
  let expectedHost = "";
  let syncQueue: Promise<void> = Promise.resolve();
  async function serializeSync<T>(operation: () => Promise<T>): Promise<T> {
    const previous = syncQueue;
    let unlock!: () => void;
    syncQueue = new Promise<void>((resolve) => { unlock = resolve; });
    await previous;
    try { return await operation(); } finally { unlock(); }
  }

  const server = createHttpsServer({ key: tls.key, cert: tls.cert, minVersion: "TLSv1.2" }, (request, response) => {
    const origin = request.headers.origin;
  const cors = origin === expectedOrigin ? {
      "Access-Control-Allow-Origin": expectedOrigin, "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Nooir-Sha256", "Vary": "Origin",
      ...(request.headers["access-control-request-private-network"] === "true" ? { "Access-Control-Allow-Private-Network": "true" } : {}),
    } : {};
    const send = (status: number, body: unknown, contentType = "application/json") => {
      const bytes = Buffer.from(JSON.stringify(body));
      response.writeHead(status, { ...cors, "Content-Type": contentType, "Cache-Control": "no-store", "Content-Length": bytes.length, "X-Content-Type-Options": "nosniff" });
      response.end(bytes);
    };
    void (async () => {
      try {
        if (origin !== expectedOrigin) { send(403, { error: "origin-denied" }); return; }
        if (request.headers.host !== expectedHost && request.headers.host !== expectedHost.replace("127.0.0.1", "localhost")) { send(421, { error: "host-denied" }); return; }
        const requestUrl = new URL(request.url ?? "/", expectedOrigin);
        if (requestUrl.pathname !== "/api/v1/pair/challenges" && requestUrl.pathname !== "/api/v1/pair/sessions" &&
            requestUrl.pathname !== "/api/v1/files" &&
            requestUrl.pathname !== "/api/v1/sync/changes" && requestUrl.pathname !== "/api/v1/sync/snapshot" && requestUrl.pathname !== "/v1/session") {
          send(404, { error: "not-found" }); return;
        }
        if (request.method === "OPTIONS") {
          const method = request.headers["access-control-request-method"];
          const headers = (request.headers["access-control-request-headers"] ?? "").toLowerCase().split(",").map((value) => value.trim()).filter(Boolean);
          if (method && !["GET", "POST", "PUT", "DELETE"].includes(method) || headers.some((header) => !["authorization", "content-type", "x-nooir-sha256"].includes(header))) {
            send(403, { error: "preflight-denied" }); return;
          }
          response.writeHead(204, cors); response.end(); return;
        }
        const readRawBody = async (maxBytes = MAX_BODY): Promise<Buffer> => {
          const parts: Buffer[] = []; let size = 0;
          for await (const chunk of request) {
            const part = Buffer.from(chunk); size += part.length;
            if (size > maxBytes) throw new Error("request-too-large");
            parts.push(part);
          }
          return Buffer.concat(parts);
        };
        const readBody = async (): Promise<unknown> => {
          const bytes = await readRawBody();
          return parseJsonNoDuplicateKeys(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
        };
        const session = () => {
          const token = request.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1];
          const grant = token ? sessions.get(token) : undefined;
          if (!grant || Date.now() >= grant.expiresAt) return null;
          return { token: token!, grant };
        };
        if (request.method === "POST" && request.url === "/api/v1/pair/challenges") {
          const body = await readBody();
          if (!record(body) || Object.keys(body).length !== 0) { send(400, { error: "invalid-pairing-challenge-request" }); return; }
          for (const [id, challenge] of challenges) if (Date.now() >= challenge.expiresAt || challenge.used) challenges.delete(id);
          if (challenges.size >= 128) { send(429, { error: "too-many-challenges" }); return; }
          // Firmware's pairing contract requires a 32-character URL-safe ID.
          // 24 random bytes encode to exactly 32 unpadded base64url characters (192 bits).
          const challengeId = randomBytes(24).toString("base64url");
          const nonce = randomBytes(32).toString("base64url");
          const expiresAt = Date.now() + CHALLENGE_MS;
          challenges.set(challengeId, { nonce, expiresAt, used: false });
          send(200, { challengeId, nonce, expiresAt });
          return;
        }
        if (request.method === "POST" && request.url === "/api/v1/pair/sessions") {
          const body = await readBody();
          if (!record(body) || Object.keys(body).sort().join(",") !== "challengeId,deviceId,identity,keyId,origin,signature" ||
              typeof body.challengeId !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(body.challengeId) ||
              body.deviceId !== deviceId || body.keyId !== keyId || body.origin !== expectedOrigin ||
              !record(body.identity) || canonicalJson(body.identity) !== canonicalJson(identity) || !text(body.signature, 108)) {
            send(400, { error: "invalid-pairing-request" }); return;
          }
          const challenge = challenges.get(body.challengeId);
          if (!challenge || challenge.used || Date.now() >= challenge.expiresAt) { send(409, { error: "challenge-expired-or-used" }); return; }
          if (sessions.size >= 32) { send(429, { error: "fixture-session-limit" }); return; }
          const signed = canonicalJson({ challengeId: body.challengeId, identity, keyId, nonce: challenge.nonce, origin: expectedOrigin, schema: "nooir-pairing-proof/1" });
          if (!verifySignature("sha256", Buffer.from(signed), { key: identityPublicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(String(body.signature), "base64url"))) {
            send(403, { error: "pairing-proof-rejected" }); return;
          }
          challenge.used = true;
          const sessionId = randomBytes(32).toString("base64url");
          const expiresAt = Date.now() + SESSION_MS;
          sessions.set(sessionId, { expiresAt, capabilities: new Set(capabilities.map((cap) => cap.name)) });
          const authorization = { sessionId, expiresAt, capabilities };
          const responseText = JSON.stringify({ schema: "nooir-device-session/1", apiVersion: "1", origin: expectedOrigin, identity,
            proof: { challengeId: body.challengeId, keyId, signature: body.signature }, authorization });
          const bytes = Buffer.from(responseText);
          response.writeHead(201, { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store", "Content-Length": bytes.length,
            "X-Content-Type-Options": "nosniff", "Authorization": `Bearer ${sessionId}`, "Access-Control-Expose-Headers": "Authorization" });
          response.end(bytes);
          return;
        }
        if (request.method === "DELETE" && request.url === "/v1/session") {
          const current = session();
          if (!current) { send(401, { error: "session-required" }); return; }
          sessions.delete(current.token); send(200, { revoked: true }); return;
        }
        if (requestUrl.pathname === "/api/v1/files" && ![...requestUrl.searchParams.keys()].some((key) => key !== "id") &&
            requestUrl.searchParams.getAll("id").length === 1 && /^[A-Za-z0-9_-]{1,64}$/.test(requestUrl.searchParams.get("id") ?? "")) {
          const current = session();
          const id = requestUrl.searchParams.get("id")!;
          if (request.method === "PUT") {
            if (!current?.grant.capabilities.has("files.write")) { send(401, { error: "file-write-session-required" }); return; }
            if (request.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() !== "application/octet-stream") { send(415, { error: "file-content-type-required" }); return; }
            const declared = request.headers["content-length"];
            const expectedDigest = request.headers["x-nooir-sha256"];
            if (!declared || !/^[1-9]\d{0,6}$/.test(declared) || Number(declared) > MAX_FILE_BYTES || !/^[a-f0-9]{64}$/.test(expectedDigest ?? "")) {
              send(400, { error: "file-size-or-digest-invalid" }); return;
            }
            const bytes = await readRawBody(MAX_FILE_BYTES);
            if (bytes.length !== Number(declared)) { send(400, { error: "file-length-mismatch" }); return; }
            const digest = createHash("sha256").update(bytes).digest("hex");
            if (digest !== expectedDigest) { send(400, { error: "file-digest-mismatch" }); return; }
            await serializeSync(async () => {
              const previous = state.files?.[id];
              if (previous && (previous.sha256 !== digest || previous.bytes !== bytes.length)) { send(409, { error: "file-id-content-mismatch" }); return; }
              if (!previous) {
                const candidate = structuredClone(state);
                candidate.files ??= {};
                candidate.files[id] = { sha256: digest, bytes: bytes.length, base64: bytes.toString("base64") };
                await atomicWrite(statePath, JSON.stringify(candidate));
                state = candidate;
              }
              send(200, { schema: "nooir.files.ack.v1", id, bytes: String(bytes.length), sha256: digest }, "application/vnd.nooir.sync.v1+json");
            });
            return;
          }
          if (request.method === "GET") {
            if (!current?.grant.capabilities.has("files.read")) { send(401, { error: "file-read-session-required" }); return; }
            const stored = state.files?.[id];
            if (!stored) { send(404, { error: "file-not-found" }); return; }
            const bytes = Buffer.from(stored.base64, "base64");
            if (bytes.length !== stored.bytes || createHash("sha256").update(bytes).digest("hex") !== stored.sha256) { send(500, { error: "stored-file-integrity-failed" }); return; }
            response.writeHead(200, { ...cors, "Content-Type": "application/octet-stream", "Content-Length": bytes.length, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
            response.end(bytes);
            return;
          }
        }
        if (request.method === "POST" && requestUrl.pathname === "/api/v1/sync/changes" && !requestUrl.search) {
          await serializeSync(async () => {
            const current = session();
            if (!current?.grant.capabilities.has("sync.push")) { send(401, { error: "sync-push-session-required" }); return; }
            if (request.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() !== "application/vnd.nooir.sync.v1+json") {
              send(415, { error: "sync-v1-content-type-required" }); return;
            }
            const rawBody = await readRawBody(64 * 1024);
            const bodyText = new TextDecoder("utf-8", { fatal: true }).decode(rawBody);
            const parsed = parseSyncV1RequestBody(bodyText);
            if (parsed.deviceId !== deviceId) { send(403, { error: "device-identity-mismatch" }); return; }
            for (const change of parsed.changes) {
              const payloadDigest = createHash("sha256").update(canonicalJson(change.payload)).digest("hex");
              if (payloadDigest !== change.payloadSha256) { send(400, { error: "payload-digest-mismatch" }); return; }
            }
            const digest = createHash("sha256").update(rawBody).digest("hex");
            const journal = state.syncV1;
            const receipt = Object.hasOwn(journal.receipts, parsed.requestId) ? journal.receipts[parsed.requestId] : undefined;
            if (receipt) { if (receipt.digest !== digest) { send(409, { error: "request-id-content-mismatch" }); return; }
              send(200, receipt.response, "application/vnd.nooir.sync.v1+json"); return; }
            const operationDigests = parsed.changes.map((change) => createHash("sha256").update(canonicalJson(change)).digest("hex"));
            for (let index = 0; index < parsed.changes.length; index += 1) {
              const previous = journal.operations[parsed.changes[index]!.operationId];
              if (previous && previous.digest !== operationDigests[index]) { send(409, { error: "operation-id-content-mismatch" }); return; }
            }
            const candidate = structuredClone(state);
            const results: Array<Record<string, unknown>> = [];
            candidate.syncV1.operations ??= {};
            candidate.syncV1.events ??= [];
            for (let index = 0; index < parsed.changes.length; index += 1) {
              const change = parsed.changes[index]!;
              const digestForOperation = operationDigests[index]!;
              const priorOperation = candidate.syncV1.operations[change.operationId];
              if (priorOperation) {
                results.push({ operationId: change.operationId, status: "replayed", ...(typeof priorOperation.result.entityRevision === "string" ? { entityRevision: priorOperation.result.entityRevision } : {}) });
                continue;
              }
              const key = `${change.entity}:${change.entityId}`;
              const stored = candidate.syncV1.entities[key];
              if (change.entity === "reading_session" && stored) {
                const replay = { operationId: change.operationId, status: "replayed", entityRevision: stored.revision };
                results.push(replay);
                candidate.syncV1.operations[change.operationId] = { digest: digestForOperation, result: replay };
              } else if ((stored?.revision ?? "0") !== change.baseRevision) {
                const conflict = { operationId: change.operationId, status: "conflict", code: "stale-base", ...(stored ? { entityRevision: stored.revision } : {}) };
                results.push(conflict);
                candidate.syncV1.operations[change.operationId] = { digest: digestForOperation, result: conflict };
              } else {
                const nextRevision = (BigInt(candidate.syncV1.cursor) + 1n).toString();
                const applied = { operationId: change.operationId, status: "applied", entityRevision: nextRevision };
                const storedChange = { entity: change.entity, mutation: change.mutation, entityId: change.entityId,
                  entityRevision: nextRevision, payload: change.payload, payloadSha256: change.payloadSha256 };
                candidate.syncV1.cursor = nextRevision;
                candidate.syncV1.entities[key] = { revision: nextRevision, payload: change.payload, entity: change.entity, mutation: change.mutation };
                candidate.syncV1.events.push({ sequence: nextRevision, ...storedChange });
                results.push(applied);
                candidate.syncV1.operations[change.operationId] = { digest: digestForOperation, result: applied };
              }
            }
            const answer = { schema: "nooir.sync.ack.v1", requestId: parsed.requestId, requestSha256: digest, cursor: candidate.syncV1.cursor, results };
            Object.defineProperty(candidate.syncV1.receipts, parsed.requestId, { value: { digest, response: answer }, enumerable: true, configurable: true, writable: true });
            if (Object.keys(candidate.syncV1.receipts).length > 2_000 || Object.keys(candidate.syncV1.operations).length > 20_000 || candidate.syncV1.events.length > 10_000) { send(507, { error: "fixture-receipt-limit" }); return; }
            await atomicWrite(statePath, JSON.stringify(candidate));
            state = candidate;
            send(200, answer, "application/vnd.nooir.sync.v1+json");
          });
          return;
        }
        if (request.method === "GET" && requestUrl.pathname === "/api/v1/sync/snapshot") {
          const current = session();
          if (!current?.grant.capabilities.has("sync.pull")) { send(401, { error: "sync-pull-session-required" }); return; }
          if ([...requestUrl.searchParams.keys()].some((key) => key !== "cursor" && key !== "limit") ||
              requestUrl.searchParams.getAll("cursor").length !== 1 || requestUrl.searchParams.getAll("limit").length !== 1) {
            send(400, { error: "snapshot-query-invalid" }); return;
          }
          const cursor = requestUrl.searchParams.get("cursor")!;
          const limitText = requestUrl.searchParams.get("limit")!;
          if (!/^(0|[1-9]\d{0,19})$/.test(cursor) || BigInt(cursor) > 18_446_744_073_709_551_615n || !/^(?:[1-9]|1[0-6])$/.test(limitText)) {
            send(400, { error: "snapshot-query-invalid" }); return;
          }
          const start = BigInt(cursor);
          const all = state.syncV1.events ?? [];
          const pending = all.filter((event) => BigInt(event.sequence) > start);
          const limit = Number(limitText);
          const changes = pending.slice(0, limit);
          const pageCursor = changes.length ? changes[changes.length - 1]!.sequence : cursor;
          const answer = { schema: "nooir.sync.snapshot.v1", fromCursor: cursor, cursor: pageCursor, hasMore: pending.length > changes.length, changes };
          send(200, answer, "application/vnd.nooir.sync.v1+json");
          return;
        }
        if (request.method === "GET" && request.url === "/v1/session") {
          const current = session();
          if (!current) { send(401, { error: "session-required" }); return; }
          send(200, { deviceId, expiresAt: current.grant.expiresAt, capabilities: [...current.grant.capabilities] });
          return;
        }
        send(405, { error: "method-not-allowed" });
      } catch (error) {
        send(400, { error: error instanceof Error ? error.message.slice(0, 240) : "invalid-request" });
      }
    })();
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(options.port ?? 0, "127.0.0.1", resolve); });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Loopback fixture failed to bind an IPv4 loopback socket.");
  expectedHost = `127.0.0.1:${address.port}`;
  return {
    url: `https://127.0.0.1:${address.port}`,
    origin: expectedOrigin,
    certPem: tls.cert.toString("utf8"),
    publicKeySpki: publicSpki,
    keyId,
    deviceId,
    identity,
    close: async () => { await new Promise<void>((resolve) => server.close(() => resolve())); await rm(directory, { recursive: true, force: true }); },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fixture = await startDevelopmentFixture({
    origin: process.env.NOOIR_FIXTURE_ORIGIN ?? "https://nooir-website.test",
    ...(process.env.NOOIR_FIXTURE_STATE ? { statePath: process.env.NOOIR_FIXTURE_STATE } : {}),
  });
  process.stdout.write(`${JSON.stringify({ type: "ready", ...fixture, close: undefined })}\n`);
  const stop = () => { void fixture.close().finally(() => process.exit(0)); };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
