import { createServer as createHttpsServer } from "node:https";
import { spawnSync } from "node:child_process";
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, randomInt, randomUUID, timingSafeEqual, sign, type KeyObject } from "node:crypto";
import { mkdir, mkdtemp, open, readFile, rename, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { canonicalJson, parseJsonNoDuplicateKeys } from "../../src/devices/canonicalJson.ts";
import { parseSyncV1Request } from "../../src/devices/syncV1Protocol.ts";

const MAX_BODY = 256 * 1024;
const MAX_STORE = 4 * 1024 * 1024;
const SESSION_MS = 10 * 60_000;
const CHALLENGE_MS = 30_000;
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

type StoredEntity = { revision: string; payload: Record<string, unknown> };
type SyncV1State = { cursor: string; entities: Record<string, StoredEntity>; receipts: Record<string, { digest: string; response: unknown }> };
type State = { schema: 1; cursor: number; entities: Record<string, StoredEntity>; receipts: Record<string, { digest: string; response: unknown }>; syncV1: SyncV1State };

function validateRequest(value: unknown): Record<string, unknown> {
  if (!record(value) || Object.keys(value).sort().join(",") !== "changes,clientId,cursor,deviceId,requestId,schema" ||
    value.schema !== "nooir-sync/1" || !text(value.clientId, 128) || !text(value.deviceId, 128) || !text(value.requestId, 128) ||
    !(value.cursor === null || text(value.cursor, 512)) || !Array.isArray(value.changes) || value.changes.length < 1 || value.changes.length > 100) {
    throw new Error("Sync request has an unsupported schema or exceeds a bounded identity/operation field.");
  }
  const ids = new Set<string>();
  for (const item of value.changes) {
    if (!record(item) || Object.keys(item).sort().join(",") !== "baseRevision,changeId,changedAt,entityId,kind,payload" ||
      !text(item.changeId, 128) || ids.has(item.changeId) || !text(item.entityId, 256) ||
      !["reading.position", "reading.stats", "annotation", "clipping"].includes(String(item.kind)) ||
      !(item.baseRevision === null || text(item.baseRevision, 128)) || typeof item.changedAt !== "string" || item.changedAt.length > 40 ||
      !Number.isFinite(Date.parse(item.changedAt)) || new Date(item.changedAt).toISOString() !== item.changedAt || !record(item.payload)) {
      throw new Error("Sync change is malformed or repeats an operation ID.");
    }
    ids.add(item.changeId);
    if (Buffer.byteLength(canonicalJson(item.payload)) > 32 * 1024) throw new Error("Sync payload exceeds 32 KiB.");
  }
  if (Buffer.byteLength(canonicalJson(value)) > MAX_BODY) throw new Error("Sync request exceeds 256 KiB.");
  return value;
}

function emptyState(): State { return { schema: 1, cursor: 0, entities: {}, receipts: {}, syncV1: { cursor: "0", entities: {}, receipts: {} } }; }

function validState(value: unknown): value is State {
  if (!record(value) || value.schema !== 1 || !Number.isSafeInteger(value.cursor) || Number(value.cursor) < 0 ||
    !record(value.entities) || !record(value.receipts)) return false;
  if (Object.keys(value.entities).length > 10_000 || Object.keys(value.receipts).length > 2_000) return false;
  const legacyValid = Object.entries(value.entities).every(([key, item]) => text(key, 512) && record(item) && text(item.revision, 128) && record(item.payload)) &&
    Object.entries(value.receipts).every(([key, item]) => text(key, 128) && record(item) && /^[a-f0-9]{64}$/.test(String(item.digest)) && "response" in item);
  if (!legacyValid) return false;
  if (!("syncV1" in value)) return true;
  const syncV1 = value.syncV1;
  return record(syncV1) && /^(0|[1-9]\d{0,19})$/.test(String(syncV1.cursor)) && record(syncV1.entities) && record(syncV1.receipts) &&
    Object.keys(syncV1.entities).length <= 10_000 && Object.keys(syncV1.receipts).length <= 2_000 &&
    Object.entries(syncV1.entities).every(([key, item]) => text(key, 512) && record(item) && text(item.revision, 20) && record(item.payload)) &&
    Object.entries(syncV1.receipts).every(([key, item]) => /^[a-f0-9]{32}$/.test(key) && record(item) && /^[a-f0-9]{64}$/.test(String(item.digest)) && "response" in item);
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
  const deviceId = `fixture-${createHash("sha256").update(resolve(statePath)).digest("hex").slice(0, 32)}`;
  const pairingCode = String(randomInt(100_000, 1_000_000));
  let state = emptyState();
  try {
    const saved = parseJsonNoDuplicateKeys(await readFile(statePath, "utf8"));
    if (!validState(saved)) throw new Error("Development Sync journal is malformed or outside its bounds.");
    state = { ...saved, syncV1: saved.syncV1 ?? emptyState().syncV1 };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") { await rm(directory, { recursive: true, force: true }); throw error; }
  }
  const challenges = new Map<string, { nonce: string; expiresAt: number; used: boolean }>();
  const sessions = new Map<string, { expiresAt: number; capabilities: Set<string> }>();
  const pairingExpiresAt = Date.now() + 5 * 60_000;
  let failedPairingAttempts = 0;
  let pairingCodeUsed = false;
  const identity = { deviceId, family: "folio-nooir", model: "X4 fixture", boardRevision: "simulated", firmwareVersion: "1.6.8-dev-fixture", buildId: "loopback-only" };
  const capabilities = [
    { name: "device.identity.read", version: 1 },
    { name: "sync.read", version: 1, maxPageSize: 100 },
    { name: "sync.write", version: 1, maxBytes: MAX_BODY },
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
      "Access-Control-Allow-Origin": expectedOrigin, "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type", "Vary": "Origin",
      ...(request.headers["access-control-request-private-network"] === "true" ? { "Access-Control-Allow-Private-Network": "true" } : {}),
    } : {};
    const send = (status: number, body: unknown) => {
      const bytes = Buffer.from(JSON.stringify(body));
      response.writeHead(status, { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store", "Content-Length": bytes.length, "X-Content-Type-Options": "nosniff" });
      response.end(bytes);
    };
    void (async () => {
      try {
        if (origin !== expectedOrigin) { send(403, { error: "origin-denied" }); return; }
        if (request.headers.host !== expectedHost && request.headers.host !== expectedHost.replace("127.0.0.1", "localhost")) { send(421, { error: "host-denied" }); return; }
        if (request.url !== "/v1/challenge" && request.url !== "/v1/pair" && request.url !== "/v1/sync" && request.url !== "/api/v1/sync/changes" && request.url !== "/v1/session") {
          send(404, { error: "not-found" }); return;
        }
        if (request.method === "OPTIONS") {
          const method = request.headers["access-control-request-method"];
          const headers = (request.headers["access-control-request-headers"] ?? "").toLowerCase().split(",").map((value) => value.trim()).filter(Boolean);
          if (method && !["GET", "POST", "DELETE"].includes(method) || headers.some((header) => !["authorization", "content-type"].includes(header))) {
            send(403, { error: "preflight-denied" }); return;
          }
          response.writeHead(204, cors); response.end(); return;
        }
        const readBody = async (): Promise<unknown> => {
          const parts: Buffer[] = []; let size = 0;
          for await (const chunk of request) {
            const part = Buffer.from(chunk); size += part.length;
            if (size > MAX_BODY) throw new Error("request-too-large");
            parts.push(part);
          }
          return parseJsonNoDuplicateKeys(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(parts)));
        };
        const session = () => {
          const token = request.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
          const grant = token ? sessions.get(token) : undefined;
          if (!grant || Date.now() >= grant.expiresAt) return null;
          return { token: token!, grant };
        };
        if (request.method === "GET" && request.url === "/v1/challenge") {
          for (const [id, challenge] of challenges) if (Date.now() >= challenge.expiresAt || challenge.used) challenges.delete(id);
          if (challenges.size >= 128) { send(429, { error: "too-many-challenges" }); return; }
          const challengeId = randomUUID();
          const nonce = randomBytes(32).toString("base64url");
          const expiresAt = Date.now() + CHALLENGE_MS;
          challenges.set(challengeId, { nonce, expiresAt, used: false });
          send(200, { challengeId, nonce, expiresAt });
          return;
        }
        if (request.method === "POST" && request.url === "/v1/pair") {
          const body = await readBody();
          if (!record(body) || Object.keys(body).sort().join(",") !== "challengeId,pairingCode" || !text(body.challengeId, 128) || !/^\d{6}$/.test(String(body.pairingCode))) { send(400, { error: "invalid-pairing-request" }); return; }
          const challenge = challenges.get(body.challengeId);
          if (!challenge || challenge.used || Date.now() >= challenge.expiresAt) { send(409, { error: "challenge-expired-or-used" }); return; }
          if (Date.now() >= pairingExpiresAt || failedPairingAttempts >= 5 || pairingCodeUsed) { send(429, { error: "pairing-window-closed-or-used" }); return; }
          const supplied = Buffer.from(String(body.pairingCode)); const expected = Buffer.from(pairingCode);
          if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) { failedPairingAttempts += 1; send(403, { error: "pairing-code-rejected" }); return; }
          if (sessions.size >= 32) { send(429, { error: "fixture-session-limit" }); return; }
          challenge.used = true;
          pairingCodeUsed = true;
          const sessionId = randomBytes(32).toString("hex");
          const expiresAt = Date.now() + SESSION_MS;
          sessions.set(sessionId, { expiresAt, capabilities: new Set(capabilities.map((cap) => cap.name)) });
          const authorization = { sessionId, expiresAt, capabilities };
          const signed = canonicalJson({ domain: "nooir-device-session-proof/1", challengeId: body.challengeId, nonce: challenge.nonce, origin: expectedOrigin, identity, authorization });
          const signature = sign("sha256", Buffer.from(signed), { key: identityPrivateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
          send(200, { schema: "nooir-device-session/1", apiVersion: "1", origin: expectedOrigin, identity,
            proof: { challengeId: body.challengeId, keyId, signature }, authorization });
          return;
        }
        if (request.method === "DELETE" && request.url === "/v1/session") {
          const current = session();
          if (!current) { send(401, { error: "session-required" }); return; }
          sessions.delete(current.token); send(200, { revoked: true }); return;
        }
        if (request.method === "POST" && request.url === "/api/v1/sync/changes") {
          await serializeSync(async () => {
            const current = session();
            if (!current?.grant.capabilities.has("sync.write")) { send(401, { error: "sync-write-session-required" }); return; }
            const parsed = parseSyncV1Request(await readBody());
            if (parsed.deviceId !== deviceId) { send(403, { error: "device-identity-mismatch" }); return; }
            for (const change of parsed.changes) {
              if (createHash("sha256").update(canonicalJson(change.payload)).digest("hex") !== change.payloadSha256) { send(400, { error: "payload-digest-mismatch" }); return; }
            }
            const digest = createHash("sha256").update(canonicalJson(parsed)).digest("hex");
            const journal = state.syncV1;
            const receipt = Object.hasOwn(journal.receipts, parsed.requestId) ? journal.receipts[parsed.requestId] : undefined;
            if (receipt) { if (receipt.digest !== digest) { send(409, { error: "request-id-content-mismatch" }); return; } send(200, receipt.response); return; }
            const currentCursor = journal.cursor === "0" ? null : journal.cursor;
            if (parsed.sinceCursor !== currentCursor) { send(409, { error: "cursor-conflict", currentCursor }); return; }
            const candidate = structuredClone(state);
            const nextRevision = (BigInt(candidate.syncV1.cursor) + 1n).toString();
            const results: Array<Record<string, unknown>> = [];
            let applied = 0;
            for (const change of parsed.changes) {
              const key = `${change.entityType}:${change.entityId}`;
              const stored = candidate.syncV1.entities[key];
              if ((stored?.revision ?? null) !== change.baseRevision) {
                results.push({ operationId: change.operationId, status: "conflict", remoteRevision: stored?.revision ?? "0", remotePayload: stored?.payload ?? {} });
              } else {
                candidate.syncV1.entities[key] = { revision: nextRevision, payload: change.payload };
                results.push({ operationId: change.operationId, status: "applied" });
                applied++;
              }
            }
            if (applied) candidate.syncV1.cursor = nextRevision;
            const nextCursor = candidate.syncV1.cursor === "0" ? null : candidate.syncV1.cursor;
            const answer = { requestId: parsed.requestId, requestDigest: digest, serverRevision: candidate.syncV1.cursor, results, nextCursor,
              snapshot: { revision: candidate.syncV1.cursor, cursor: nextCursor } };
            Object.defineProperty(candidate.syncV1.receipts, parsed.requestId, { value: { digest, response: answer }, enumerable: true, configurable: true, writable: true });
            if (Object.keys(candidate.syncV1.receipts).length > 2_000) { send(507, { error: "fixture-receipt-limit" }); return; }
            await atomicWrite(statePath, JSON.stringify(candidate));
            state = candidate;
            send(200, answer);
          });
          return;
        }
        if (request.method === "POST" && request.url === "/v1/sync") {
          await serializeSync(async () => {
            const current = session();
            if (!current?.grant.capabilities.has("sync.write")) { send(401, { error: "sync-write-session-required" }); return; }
            const parsed = validateRequest(await readBody());
            if (parsed.deviceId !== deviceId) { send(403, { error: "device-identity-mismatch" }); return; }
            const digest = createHash("sha256").update(canonicalJson(parsed)).digest("hex");
            const requestId = String(parsed.requestId);
            const receipt = Object.hasOwn(state.receipts, requestId) ? state.receipts[requestId] : undefined;
            if (receipt) { if (receipt.digest !== digest) { send(409, { error: "request-id-content-mismatch" }); return; } send(200, receipt.response); return; }
            const cursor = state.cursor === 0 ? null : String(state.cursor);
            if (parsed.cursor !== cursor) { send(409, { error: "cursor-conflict", currentCursor: cursor }); return; }
            const candidate = structuredClone(state);
            const accepted: string[] = [];
            const conflicts: Array<{ changeId: string; serverRevision: string; serverPayload: Record<string, unknown> }> = [];
            const nextRevision = candidate.cursor + 1;
            for (const change of parsed.changes as Array<Record<string, unknown>>) {
              const key = `${change.kind}:${change.entityId}`;
              const stored = candidate.entities[key];
              if ((stored?.revision ?? null) !== change.baseRevision) {
                conflicts.push({ changeId: String(change.changeId), serverRevision: stored?.revision ?? "0", serverPayload: stored?.payload ?? {} });
              } else {
                candidate.entities[key] = { revision: String(nextRevision), payload: change.payload as Record<string, unknown> };
                accepted.push(String(change.changeId));
              }
            }
            if (accepted.length) candidate.cursor = nextRevision;
            const nextCursor = candidate.cursor === 0 ? null : String(candidate.cursor);
            const answer = { schema: "nooir-sync/1", requestId, acceptedChangeIds: accepted, conflicts, nextCursor };
            Object.defineProperty(candidate.receipts, requestId, { value: { digest, response: answer }, enumerable: true, configurable: true, writable: true });
            if (Object.keys(candidate.receipts).length > 2_000) { send(507, { error: "fixture-receipt-limit" }); return; }
            await atomicWrite(statePath, JSON.stringify(candidate));
            state = candidate;
            send(200, answer);
          });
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
    pairingCode,
    certPem: tls.cert.toString("utf8"),
    publicKeySpki: publicSpki,
    deviceId,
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
