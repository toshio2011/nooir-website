import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, request as httpsRequest, type Server } from "node:https";
import { generateKeyPairSync, createHash, sign, type KeyObject } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { canonicalJson } from "./canonicalJson";
import { createDevRelayMiddleware, createOwnerRelayMiddleware } from "./devRelayFixture";
import { SYNC_SCHEMA } from "./syncProtocol";
import type { DeviceIdentity } from "./sessionProtocol";
import { WebsiteRelayContractClient, type FileGrantRequest, type PluginAction, type PluginInventoryEntry } from "./websiteRelayContractClient";

const identity: DeviceIdentity = { deviceId: "sim-x4-fixture", family: "folio-nooir", model: "x4-simulator", boardRevision: "test", firmwareVersion: "1.6.8-dev", buildId: "test-run" };
const capabilities = [
  { name: "sync.push", version: 1 }, { name: "device.read", version: 1 },
  { name: "files.read", version: 1 }, { name: "files.write", version: 1 }, { name: "files.grants", version: 1 },
  { name: "plugins.actions", version: 1 },
];
const uploadIds = new Set(["upload-one", "upload-two", "grant-upload-new"]);
const downloadBytes = Buffer.from("synthetic downloadable EPUB");
const developmentFiles = { "download-one": { name: "fixture-book.epub", bytes: downloadBytes } };
const uploadBytes = Buffer.from("synthetic uploaded EPUB");
const websiteToken = "w".repeat(43);
const pluginDigest = "a".repeat(64);
let fixtureNow = Date.now();
let dir = "", server: Server, port = 0, origin = "", ca = Buffer.alloc(0);
let devicePrivateKey: KeyObject, devicePublicKey = "", storePath = "";

function request(path: string, body?: unknown, token?: string, requestOrigin = origin, method = body === undefined ? "GET" : "POST", cookie?: string,
  apiPrefix: "/api/dev/v1" | "/api/v1" = "/api/dev/v1", sendOrigin = true, jsonMediaType = "application/json") {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: any }>((resolve, reject) => {
    const payload = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
    const req = httpsRequest({
      hostname: "127.0.0.1", servername: "localhost", port, path: `${apiPrefix}${path}`, method, ca,
      headers: { host: `localhost:${port}`, ...(sendOrigin ? { origin: requestOrigin } : {}),
        ...(payload ? { "content-type": Buffer.isBuffer(body) ? "application/octet-stream" : jsonMediaType, "content-length": payload.length } : {}),
        ...(Buffer.isBuffer(body) ? { "x-nooir-sha256": createHash("sha256").update(body).digest("hex") } : {}),
        ...(cookie ? { cookie } : {}),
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

async function startRelay(beforePersist?: () => void, ownerMode = false) {
  const reservation = createServer();
  await new Promise<void>((resolve, reject) => { reservation.once("error", reject); reservation.listen(0, "127.0.0.1", resolve); });
  port = (reservation.address() as { port: number }).port;
  await new Promise<void>((resolve) => reservation.close(() => resolve()));
  origin = `https://localhost:${port}`;
  const relayOptions = {
    expectedOrigin: origin, storagePath: storePath,
    devices: { [identity.deviceId]: { identity, publicKeyPem: devicePublicKey, capabilities } },
    files: developmentFiles, uploadIds,
    pluginInventory: { [identity.deviceId]: [{ id: "reader-meta", version: "1.0.0", catalogSha256: pluginDigest,
      declaredCapabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"], installedState: "installed" }] },
    now: () => fixtureNow,
    ...(beforePersist ? { beforePersist } : {}),
  };
  const middleware = ownerMode ? createOwnerRelayMiddleware({ ...relayOptions, resolveWebsiteSession: (req) =>
    req.headers.cookie === `nooir_owner_user=${websiteToken}` ? { userId: "synthetic-owner", pairedDeviceIds: [identity.deviceId] } : undefined }) :
    createDevRelayMiddleware({ ...relayOptions, websiteSessions: { [websiteToken]: { userId: "synthetic-website-user", pairedDeviceIds: [identity.deviceId] } } });
  server = createServer({ key: await readFile(join(dir, "server-key.pem")), cert: await readFile(join(dir, "server-cert.pem")) }, (req, res) => { void middleware(req, res); });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
}
async function stopRelay() { await new Promise<void>((resolve) => server.close(() => resolve())); }
async function pair(apiPrefix: "/api/dev/v1" | "/api/v1" = "/api/dev/v1") {
  const challengeResponse = await request("/pair/challenges", {}, undefined, origin, "POST", undefined, apiPrefix);
  expect(challengeResponse.status).toBe(200);
  const challenge = challengeResponse.body;
  const keyId = createHash("sha256").update(Buffer.from(devicePublicKey.replace(/-----[^-]+-----|\s/g, ""), "base64")).digest("hex");
  const proof = canonicalJson({ schema: "nooir-pairing-proof/1", challengeId: challenge.challengeId, nonce: challenge.nonce, origin, identity, keyId });
  const signature = sign("sha256", Buffer.from(proof), devicePrivateKey).toString("base64url");
  const session = await request("/pair/sessions", { challengeId: challenge.challengeId, deviceId: identity.deviceId, origin, identity, keyId, signature }, undefined, origin, "POST", undefined, apiPrefix);
  expect(session.status).toBe(201);
  expect(session.body.schema).toBe("nooir-device-session/1");
  return String(session.headers.authorization).replace(/^Bearer /, "");
}
function syncRequest(requestId: string, baseRevision: string | null, entityId = "book-1:note-1") {
  return { schema: SYNC_SCHEMA, clientId: "browser-fixture", deviceId: identity.deviceId, requestId, cursor: null, changes: [{ changeId: `change-${requestId}`, kind: "annotation", entityId, baseRevision, changedAt: "2026-12-15T00:00:00.000Z", payload: { text: "synthetic note" } }] };
}
function websiteClient(cookie = `nooir_dev_user=${websiteToken}`, apiPrefix: "/api/dev/v1" | "/api/v1" = "/api/dev/v1") {
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    if (url.origin !== origin || !url.pathname.startsWith(apiPrefix)) throw new Error("Fixture website client escaped the local API origin.");
    const requestPath = `${url.pathname.slice(apiPrefix.length)}${url.search}`;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const result = await request(requestPath, body, undefined, origin, init?.method ?? "GET", cookie, apiPrefix);
    return new Response(result.status === 204 ? null : JSON.stringify(result.body), { status: result.status,
      headers: result.status === 204 ? {} : { "content-type": "application/json" } });
  }) as typeof fetch;
  return new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, apiPrefix, fetcher });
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
    const accepted = await request("/sync/changes", first, token, origin, "POST", undefined, "/api/dev/v1", true, "application/vnd.nooir.sync.v1+json");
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
    expect(changed.status, JSON.stringify(changed.body)).toBe(409);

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

  it("persists file grants across restart, replays idempotently, acknowledges only verified completion and expires safely", async () => {
    const client = websiteClient(), deviceToken = await pair();
    const grantRequest: FileGrantRequest = { requestId: "1".repeat(32), deviceId: identity.deviceId, operation: "download_to_device",
      fileId: "download-one", path: "/Books/Inbox", filename: "fixture-book.epub", overwrite: false };
    const grant = await client.createFileGrant(identity.deviceId, grantRequest);
    expect(grant).toMatchObject({ schema: "nooir.file-grant.v1", deviceId: identity.deviceId, operation: "download_to_device",
      bytes: downloadBytes.length, sha256: createHash("sha256").update(downloadBytes).digest("hex") });
    await expect(client.createFileGrant(identity.deviceId, grantRequest)).resolves.toEqual(grant);
    const uploadGrantRequest: FileGrantRequest = { requestId: "8".repeat(32), deviceId: identity.deviceId, operation: "upload_from_device",
      fileId: "grant-upload-new", path: "/Books/Outbox", filename: "upload.epub", overwrite: false };
    const uploadGrant = await client.createFileGrant(identity.deviceId, uploadGrantRequest);
    expect(uploadGrant).toMatchObject({ bytes: 0, sha256: "" });
    expect((await request("/sync/changes", syncRequest("grant-sync-interleave", null, "grant-sync-record"), deviceToken)).body.acceptedChangeIds)
      .toEqual(["change-grant-sync-interleave"]);
    const changed = await request("/file-grants", { schema: "nooir.file-grant.request.v1", ...grantRequest, filename: "changed.epub" }, undefined, origin, "POST", `nooir_dev_user=${websiteToken}`);
    expect(changed.status, JSON.stringify(changed.body)).toBe(409);
    expect((await request("/file-grants/pending", undefined, undefined)).status).toBe(401);
    const pending = await request("/file-grants/pending", undefined, deviceToken);
    expect(pending.body.schema).toBe("nooir.file-grants.v1");
    expect(pending.body.grants).toEqual(expect.arrayContaining([
      expect.objectContaining({ grantId: grant.grantId, deviceId: identity.deviceId, bytes: String(downloadBytes.length), sha256: grant.sha256, expiresAt: grant.expiresAt }),
      expect.objectContaining({ grantId: uploadGrant.grantId, operation: "upload_from_device", bytes: "0", sha256: "" }),
    ]));
    expect((await request("/file-grants/pending", undefined, deviceToken)).body).toEqual(pending.body);

    await stopRelay(); await startRelay();
    const afterRestartToken = await pair();
    expect((await request("/file-grants/pending", undefined, afterRestartToken)).body).toEqual(pending.body);
    const ackBody = { schema: "nooir.file-grant-ack.v1", grantId: grant.grantId, result: "completed", resultCode: "ok" };
    const ack = await request(`/file-grants/${grant.grantId}/ack`, ackBody, afterRestartToken);
    expect(ack.body).toEqual({ schema: "nooir.file-grant-ack.v1", grantId: grant.grantId, state: "acknowledged" });
    expect((await request(`/file-grants/${grant.grantId}/ack`, ackBody, afterRestartToken)).headers["x-nooir-replayed"]).toBe("true");
    expect((await request("/file-grants/pending", undefined, afterRestartToken)).body.grants).toMatchObject([{ grantId: uploadGrant.grantId }]);
    const uploadAckBody = { ...ackBody, grantId: uploadGrant.grantId };
    expect((await request(`/file-grants/${uploadGrant.grantId}/ack`, uploadAckBody, afterRestartToken)).status).toBe(409);
    const verifiedUpload = await request("/files?id=grant-upload-new", uploadBytes, afterRestartToken, origin, "PUT");
    expect(verifiedUpload.body).toEqual({ schema: "nooir.files.ack.v1", id: "grant-upload-new", bytes: String(uploadBytes.length),
      sha256: createHash("sha256").update(uploadBytes).digest("hex") });
    expect((await request(`/file-grants/${uploadGrant.grantId}/ack`, uploadAckBody, afterRestartToken)).body).toMatchObject({ state: "acknowledged" });
    expect((await request("/file-grants/pending", undefined, afterRestartToken)).body.grants).toEqual([]);

    const restartedClient = websiteClient();
    const expiringRequest = { ...grantRequest, requestId: "2".repeat(32) };
    const expiring = await restartedClient.createFileGrant(identity.deviceId, expiringRequest);
    fixtureNow = expiring.expiresAt + 1;
    const expiryToken = await pair();
    expect((await request("/file-grants/pending", undefined, expiryToken)).body.grants).toEqual([]);
    expect((await request(`/file-grants/${expiring.grantId}/ack`, { ...ackBody, grantId: expiring.grantId }, expiryToken)).status).toBe(409);
    fixtureNow = Date.now();
    const revoked = await restartedClient.createFileGrant(identity.deviceId, { ...grantRequest, requestId: "6".repeat(32) });
    const revocationToken = await pair();
    const revokedSession = await request("/session/revoke", {}, revocationToken, origin, "POST");
    expect(revokedSession.body, JSON.stringify(revokedSession)).toMatchObject({ revoked: true });
    const repairedToken = await pair();
    expect((await request("/file-grants/pending", undefined, repairedToken)).body.grants).toEqual([]);
    expect((await request(`/file-grants/${revoked.grantId}/ack`, { ...ackBody, grantId: revoked.grantId }, repairedToken)).status).toBe(409);
  });

  it("persists Plugin Hub permissions and digest-bound action receipts with restart, retry, expiry and revocation", async () => {
    const client = websiteClient(), deviceToken = await pair();
    const inventory = await client.getPluginInventory(identity.deviceId);
    const entry = inventory.entries[0]! as PluginInventoryEntry;
    expect(entry).toMatchObject({ id: "reader-meta", version: "1.0.0", catalogSha256: pluginDigest,
      declaredCapabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] });
    const permission = { schema: "nooir.plugin-permission.v1" as const, deviceId: identity.deviceId, pluginId: entry.id, version: entry.version,
      catalogSha256: entry.catalogSha256, capabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] as ("ReaderMetadataRead" | "ReaderProgressEventsV1")[] };
    await expect(client.setPluginPermissions(permission, entry)).resolves.toEqual(permission);
    await expect(client.getPluginPermissions(identity.deviceId, entry)).resolves.toEqual(permission);
    const permissionQuery = `/plugins/permissions?pluginId=${encodeURIComponent(entry.id)}&version=${encodeURIComponent(entry.version)}&catalogSha256=${entry.catalogSha256}`;
    const devicePermission = await request(permissionQuery, undefined, deviceToken);
    expect(devicePermission).toMatchObject({ status: 200, body: permission });
    expect(devicePermission.headers["content-type"]).toContain("application/vnd.nooir.plugin-permission.v1+json");
    expect((await request(permissionQuery, undefined)).status).toBe(401);
    expect((await request(`${permissionQuery}&extra=1`, undefined, deviceToken)).status).toBe(400);
    expect((await request(`${permissionQuery}&version=1.0.0`, undefined, deviceToken)).status).toBe(400);
    expect((await request(permissionQuery.replace(entry.catalogSha256, "b".repeat(64)), undefined, deviceToken)).status).toBe(409);
    const deniedPermission = await request("/plugins/permissions", { ...permission, capabilities: ["ReaderMetadataRead", "UnknownCapability"] }, undefined, origin, "PUT", `nooir_dev_user=${websiteToken}`);
    expect(deniedPermission.status).toBe(400);

    const actionRequest: PluginAction = { schema: "nooir.plugin-action.request.v1", requestId: "3".repeat(32), deviceId: identity.deviceId,
      pluginId: entry.id, version: entry.version, catalogSha256: entry.catalogSha256, action: "enable" };
    const queued = await client.queuePluginAction(actionRequest, entry);
    await expect(client.queuePluginAction(actionRequest, entry)).resolves.toEqual(queued);
    expect((await request("/sync/changes", syncRequest("plugin-sync-interleave", null, "plugin-sync-record"), deviceToken)).body.acceptedChangeIds)
      .toEqual(["change-plugin-sync-interleave"]);
    const changed = await request("/plugins/actions", { ...actionRequest, action: "disable" }, undefined, origin, "POST", `nooir_dev_user=${websiteToken}`);
    expect(changed.status).toBe(409);
    const pending = await request("/plugins/actions/pending", undefined, deviceToken);
    expect(pending.body).toMatchObject({ schema: "nooir.plugin-actions.v1", actions: [{ actionId: queued.actionId, deviceId: identity.deviceId,
      pluginId: entry.id, version: entry.version, catalogSha256: entry.catalogSha256, action: "enable" }] });

    await stopRelay(); await startRelay();
    const afterRestartToken = await pair();
    expect((await request("/plugins/actions/pending", undefined, afterRestartToken)).body).toEqual(pending.body);
    expect((await request(permissionQuery, undefined, afterRestartToken)).body).toEqual(permission);
    const ackBody = { schema: "nooir.plugin-action-ack.v1", actionId: queued.actionId, deviceId: identity.deviceId, result: "completed", resultCode: "ok" };
    const ack = await request(`/plugins/actions/${queued.actionId}/ack`, ackBody, afterRestartToken);
    expect(ack.body).toEqual({ schema: "nooir.plugin-action-ack.v1", actionId: queued.actionId, state: "acknowledged" });
    expect((await request(`/plugins/actions/${queued.actionId}/ack`, ackBody, afterRestartToken)).headers["x-nooir-replayed"]).toBe("true");
    const status = await websiteClient().getPluginActionStatus(identity.deviceId, queued.actionId);
    expect(status).toMatchObject({ state: "acknowledged", catalogSha256: entry.catalogSha256 });

    const restartedClient = websiteClient();
    const expiring = await restartedClient.queuePluginAction({ ...actionRequest, requestId: "4".repeat(32) }, entry);
    fixtureNow = Date.now() + 24 * 60 * 60 * 1000 + 1;
    const expiryToken = await pair();
    expect((await request("/plugins/actions/pending", undefined, expiryToken)).body).toMatchObject({ actions: [] });
    await expect(websiteClient().getPluginActionStatus(identity.deviceId, expiring.actionId)).resolves.toMatchObject({ state: "expired", requestId: "4".repeat(32) });
    expect((await request(`/plugins/actions/${expiring.actionId}/ack`, { ...ackBody, actionId: expiring.actionId }, expiryToken)).status).toBe(409);
    fixtureNow = Date.now();
    await expect(restartedClient.setPluginPermissions({ ...permission, capabilities: [] }, entry)).resolves.toMatchObject({ capabilities: [] });
    const permissionRevocationToken = await pair();
    expect((await request(permissionQuery, undefined, permissionRevocationToken)).body).toEqual({ ...permission, capabilities: [] });
    const revoked = await restartedClient.queuePluginAction({ ...actionRequest, requestId: "7".repeat(32) }, entry);
    const revocationToken = await pair();
    expect((await request("/session/revoke", {}, revocationToken, origin, "POST")).body.revoked).toBe(true);
    expect((await request("/plugins/actions/pending", undefined, revocationToken)).status).toBe(401);
    const repairedToken = await pair();
    expect((await request("/plugins/actions/pending", undefined, repairedToken)).body.actions).toEqual([]);
    expect((await request(permissionQuery, undefined, repairedToken)).body).toEqual({ ...permission, capabilities: [] });
    await expect(websiteClient().getPluginActionStatus(identity.deviceId, revoked.actionId)).resolves.toMatchObject({ state: "revoked" });
  });

  it("does not expose account-scoped operations without an explicit paired Website session", async () => {
    const body = { schema: "nooir.file-grant.request.v1", requestId: "5".repeat(32), deviceId: identity.deviceId,
      operation: "download_to_device", fileId: "download-one", path: "/Books", filename: "fixture-book.epub", overwrite: false };
    expect((await request("/file-grants", body, undefined, origin, "POST", "nooir_dev_user=not-a-session" )).status).toBe(403);
    expect((await request(`/plugins?deviceId=${identity.deviceId}`, undefined)).status).toBe(403);
    const revoked = await request("/website/session/revoke", { schema: "nooir.website-session-revoke.v1" }, undefined, origin, "POST", `nooir_dev_user=${websiteToken}`);
    expect(revoked.status).toBe(204);
    await stopRelay(); await startRelay();
    expect((await request("/file-grants", body, undefined, origin, "POST", `nooir_dev_user=${websiteToken}`)).status).toBe(403);
    expect((await request(`/plugins?deviceId=${identity.deviceId}`, undefined, undefined, origin, "GET", `nooir_dev_user=${websiteToken}`)).status).toBe(403);
    const deviceToken = await pair();
    expect((await request("/file-grants/pending", undefined, deviceToken)).body.grants).toEqual([]);
    expect((await request("/plugins/actions/pending", undefined, deviceToken)).body.actions).toEqual([]);
  });

  it("serves the owner-configured /api/v1 plugin workflow with host-authenticated sessions", async () => {
    await stopRelay(); await startRelay(undefined, true);
    const cookie = `nooir_owner_user=${websiteToken}`;
    const client = websiteClient(cookie, "/api/v1");
    const inventory = await client.getPluginInventory(identity.deviceId);
    expect((await request(`/plugins?deviceId=${identity.deviceId}`, undefined, undefined, origin, "GET", cookie, "/api/v1", false)).status).toBe(200);
    const entry = inventory.entries[0]!;
    expect(entry).toMatchObject({ id: "reader-meta", version: "1.0.0", catalogSha256: pluginDigest });
    await expect(client.getPluginPermissions(identity.deviceId, entry)).resolves.toMatchObject({ capabilities: [] });
    const permission = { schema: "nooir.plugin-permission.v1" as const, deviceId: identity.deviceId, pluginId: entry.id,
      version: entry.version, catalogSha256: entry.catalogSha256, capabilities: ["ReaderProgressEventsV1"] as const };
    expect((await request(`/plugins/permissions?deviceId=${identity.deviceId}&pluginId=${entry.id}&version=${entry.version}&catalogSha256=${entry.catalogSha256}`, undefined,
      undefined, origin, "GET", "", "/api/v1")).status).toBe(403);
    await expect(client.setPluginPermissions({ ...permission, capabilities: [...permission.capabilities] }, entry)).resolves.toMatchObject(permission);
    await expect(client.getPluginPermissions(identity.deviceId, entry)).resolves.toMatchObject(permission);
    const action = await client.queuePluginAction({ schema: "nooir.plugin-action.request.v1", requestId: "b".repeat(32), deviceId: identity.deviceId,
      pluginId: entry.id, version: entry.version, catalogSha256: entry.catalogSha256, action: "enable" }, entry);
    const deviceToken = await pair("/api/v1");
    const pending = await request("/plugins/actions/pending", undefined, deviceToken, origin, "GET", undefined, "/api/v1", false);
    expect(pending.body.actions[0]).toMatchObject({ actionId: action.actionId, requestId: action.requestId, pluginId: entry.id, action: "enable" });
    const ack = await request(`/plugins/actions/${action.actionId}/ack`, { schema: "nooir.plugin-action-ack.v1", actionId: action.actionId,
      deviceId: identity.deviceId, result: "completed", resultCode: "ok" }, deviceToken, origin, "POST", undefined, "/api/v1");
    expect(ack.body.state).toBe("acknowledged");
    await expect(client.getPluginActionStatus(identity.deviceId, action.actionId)).resolves.toMatchObject({ state: "acknowledged", result: "completed" });
    expect((await request(`/plugins?deviceId=${identity.deviceId}`, undefined, undefined, origin, "GET", "", "/api/v1")).status).toBe(403);
  });
});

