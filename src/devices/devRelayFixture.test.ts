import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, request as httpsRequest, type Server } from "node:https";
import { generateKeyPairSync, createHash, sign, type KeyObject } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { canonicalJson } from "./canonicalJson";
import { createDevRelayMiddleware } from "./devRelayFixture";
import { SYNC_SCHEMA } from "./syncProtocol";
import type { DeviceIdentity } from "./sessionProtocol";

const identity: DeviceIdentity = { deviceId: "sim-x4-fixture", family: "folio-nooir", model: "x4-simulator", boardRevision: "test", firmwareVersion: "1.6.8-dev", buildId: "test-run" };
const capabilities = [
  { name: "sync.push", version: 1 }, { name: "device.read", version: 1 },
  { name: "files.read", version: 1 }, { name: "files.write", version: 1 },
];
const uploadIds = new Set(["upload-one", "upload-two"]);
const downloadBytes = Buffer.from("synthetic downloadable EPUB");
const developmentFiles = { "download-one": { name: "fixture-book.epub", bytes: downloadBytes } };
const uploadBytes = Buffer.from("synthetic uploaded EPUB");
let dir = "", server: Server, port = 0, origin = "", ca = Buffer.alloc(0);
let devicePrivateKey: KeyObject, devicePublicKey = "", storePath = "";

function request(path: string, body?: unknown, token?: string, requestOrigin = origin, method = body === undefined ? "GET" : "POST") {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: any }>((resolve, reject) => {
    const payload = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
    const req = httpsRequest({
      hostname: "127.0.0.1", servername: "localhost", port, path: `/api/dev/v1${path}`, method, ca,
      headers: { host: `localhost:${port}`, origin: requestOrigin,
        ...(payload ? { "content-type": Buffer.isBuffer(body) ? "application/octet-stream" : "application/json", "content-length": payload.length } : {}),
        ...(Buffer.isBuffer(body) ? { "x-nooir-sha256": createHash("sha256").update(body).digest("hex") } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}) },
    }, (res) => {
      const chunks: Buffer[] = []; res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      res.on("end", () => {
        const bytes = Buffer.concat(chunks);
        let body: any;
        try {
          const contentType = String(res.headers["content-type"] ?? "");
          body = /application\/json|\+json/i.test(contentType) ? JSON.parse(bytes.toString("utf8")) : bytes;
        } catch { body = undefined; }
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body });
      });
    });
    req.on("error", reject); if (payload) req.write(payload); req.end();
  });
}

async function startRelay(beforePersist?: () => void) {
  const reservation = createServer();
  await new Promise<void>((resolve, reject) => { reservation.once("error", reject); reservation.listen(0, "127.0.0.1", resolve); });
  port = (reservation.address() as { port: number }).port;
  await new Promise<void>((resolve) => reservation.close(() => resolve()));
  origin = `https://localhost:${port}`;
  const middleware = createDevRelayMiddleware({
    expectedOrigin: origin, storagePath: storePath,
    devices: { [identity.deviceId]: { identity, publicKeyPem: devicePublicKey, capabilities } },
    files: developmentFiles, uploadIds,
    ...(beforePersist ? { beforePersist } : {}),
  });
  server = createServer({ key: await readFile(join(dir, "server-key.pem")), cert: await readFile(join(dir, "server-cert.pem")) }, (req, res) => { void middleware(req, res); });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
}
async function stopRelay() { await new Promise<void>((resolve) => server.close(() => resolve())); }
async function pair() {
  const challengeResponse = await request("/pair/challenges", {});
  expect(challengeResponse.status).toBe(200);
  const challenge = challengeResponse.body;
  const keyId = createHash("sha256").update(Buffer.from(devicePublicKey.replace(/-----[^-]+-----|\s/g, ""), "base64")).digest("hex");
  const proof = canonicalJson({ schema: "nooir-pairing-proof/1", challengeId: challenge.challengeId, nonce: challenge.nonce, origin, identity, keyId });
  const signature = sign("sha256", Buffer.from(proof), devicePrivateKey).toString("base64url");
  const session = await request("/pair/sessions", { challengeId: challenge.challengeId, deviceId: identity.deviceId, origin, identity, keyId, signature });
  expect(session.status).toBe(201);
  expect(session.body.schema).toBe("nooir-device-session/1");
  return String(session.headers.authorization).replace(/^Bearer /, "");
}
function syncRequest(requestId: string, baseRevision: string | null, entityId = "book-1:note-1") {
  return { schema: SYNC_SCHEMA, clientId: "browser-fixture", deviceId: identity.deviceId, requestId, cursor: null, changes: [{ changeId: `change-${requestId}`, kind: "annotation", entityId, baseRevision, changedAt: "2026-12-15T00:00:00.000Z", payload: { text: "synthetic note" } }] };
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "nooir-relay-test-")); storePath = join(dir, "state.json");
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", join(dir, "ca-key.pem"), "-out", join(dir, "ca.pem"), "-subj", "/CN=Nooir Ephemeral Test CA", "-days", "1", "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign,cRLSign"], { stdio: "ignore" });
  execFileSync("openssl", ["req", "-new", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", join(dir, "server-key.pem"), "-out", join(dir, "server.csr"), "-subj", "/CN=localhost"], { stdio: "ignore" });
  await writeFile(join(dir, "server.ext"), `[server]\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1\n`);
  execFileSync("openssl", ["x509", "-req", "-in", join(dir, "server.csr"), "-CA", join(dir, "ca.pem"), "-CAkey", join(dir, "ca-key.pem"), "-CAcreateserial", "-out", join(dir, "server-cert.pem"), "-days", "1", "-extfile", join(dir, "server.ext"), "-extensions", "server"], { stdio: "ignore" });
  ca = await readFile(join(dir, "ca.pem"));
  const pairKeys = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  devicePrivateKey = pairKeys.privateKey; devicePublicKey = pairKeys.publicKey.export({ type: "spki", format: "pem" }).toString();
  await startRelay();
}, 30000);

afterAll(async () => { if (server?.listening) await stopRelay(); if (dir) await rm(dir, { recursive: true, force: true }); });

describe("authenticated loopback relay fixture", () => {
  it("requires the exact website origin and signed one-use device proof; sessions can be revoked", async () => {
    expect((await request("/pair/challenges", {}, undefined, "https://attacker.invalid")).status).toBe(403);
    const token = await pair();
    expect((await request("/device", undefined, token)).body.identity).toEqual(identity);
    expect((await request("/session/revoke", {}, token, origin, "POST")).body.revoked).toBe(true);
    expect((await request("/device", undefined, token)).status).toBe(401);
  });

  it("persists revisions and idempotency receipts across restart and reports conflicts without overwriting", async () => {
    const token = await pair(), first = syncRequest("request-1", null);
    const accepted = await request("/sync/changes", first, token);
    expect(accepted.body.acceptedChangeIds).toEqual(["change-request-1"]);
    const replay = await request("/sync/changes", first, token);
    expect(replay.headers["x-nooir-replayed"]).toBe("true"); expect(replay.body).toEqual(accepted.body);
    expect((await request("/sync/changes", syncRequest("request-1", "different"), token)).status).toBe(409);
    const conflict = await request("/sync/changes", syncRequest("request-2", null), token);
    expect(conflict.body.conflicts[0]).toMatchObject({ serverRevision: "r1", serverPayload: { text: "synthetic note" } });

    await stopRelay(); await startRelay();
    const afterRestart = await pair();
    expect((await request("/sync/changes", first, afterRestart)).headers["x-nooir-replayed"]).toBe("true");
    expect((await request("/sync/changes", syncRequest("request-3", "r1"), afterRestart)).body.acceptedChangeIds).toEqual(["change-request-3"]);
  });

  it("authorizes file reads and returns exact bytes with length and digest metadata", async () => {
    const token = await pair();
    expect((await request("/files?id=download-one")).status).toBe(401);
    expect((await request("/files?id=not-issued", uploadBytes, token, origin, "PUT")).status).toBe(400);
    const downloaded = await request("/files?id=download-one", undefined, token);
    expect(downloaded.status).toBe(200);
    expect(downloaded.body).toEqual(downloadBytes);
    expect(downloaded.headers["content-type"]).toBe("application/octet-stream");
    expect(downloaded.headers["content-length"]).toBe(String(downloadBytes.length));
    expect(downloaded.headers["x-nooir-sha256"]).toBe(createHash("sha256").update(downloadBytes).digest("hex"));
    expect(downloaded.headers["content-disposition"]).toContain("fixture-book.epub");
    expect((await request("/files?id=missing", undefined, token)).status).toBe(404);

    const first = await request("/files?id=upload-one", uploadBytes, token, origin, "PUT");
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      schema: "nooir.files.ack.v1", id: "upload-one", bytes: String(uploadBytes.length),
      sha256: createHash("sha256").update(uploadBytes).digest("hex"),
    });
    const replay = await request("/files?id=upload-one", uploadBytes, token, origin, "PUT");
    expect(replay.headers["x-nooir-replayed"]).toBe("true");
    expect(replay.body).toEqual(first.body);
    const changed = await request("/files?id=upload-one", Buffer.from("different bytes"), token, origin, "PUT");
    expect(changed.status).toBe(409);

    await stopRelay(); await startRelay();
    const afterRestart = await request("/files?id=upload-one", undefined, await pair());
    expect(afterRestart.body).toEqual(uploadBytes);
  });

  it("keeps failed upload commits retryable without publishing incomplete file data", async () => {
    await stopRelay(); await startRelay(() => { throw new Error("synthetic interrupted commit"); });
    const failed = await request("/files?id=upload-two", uploadBytes, await pair(), origin, "PUT");
    expect(failed.status).toBe(503);
    await stopRelay(); await startRelay();
    const token = await pair();
    const retry = await request("/files?id=upload-two", uploadBytes, token, origin, "PUT");
    expect(retry.status).toBe(200);
    expect((await request("/files?id=upload-two", undefined, token)).body).toEqual(uploadBytes);
  });

  it("does not commit a failed persistence write and accepts a safe retry", async () => {
    await stopRelay(); await startRelay(() => { throw new Error("synthetic interrupted commit"); });
    const token = await pair(), candidate = syncRequest("request-failure", null, "book-2:note-2");
    expect((await request("/sync/changes", candidate, token)).status).toBe(503);
    await stopRelay(); await startRelay();
    expect((await request("/sync/changes", candidate, await pair())).body.acceptedChangeIds).toEqual(["change-request-failure"]);
  });
});

