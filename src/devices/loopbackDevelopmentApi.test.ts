import { spawn } from "node:child_process";
import { request as httpsRequest } from "node:https";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createPrivateKey, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { LoopbackDevelopmentApiClient } from "./loopbackDevelopmentApi";
import { canonicalJson } from "./canonicalJson";

const origin = "https://127.0.0.1:4173";
const serverPath = fileURLToPath(new URL("../../scripts/device-fixture/server.ts", import.meta.url));
const children: Array<ReturnType<typeof spawn>> = [];
const tempDirs: string[] = [];
type Ready = { url: string; certPem: string; publicKeySpki: string; deviceId: string; keyId: string; identity: { deviceId: string; family: string; model: string; boardRevision: string; firmwareVersion: string; buildId: string } };

afterEach(async () => {
  for (const child of children.splice(0)) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    child.kill("SIGTERM");
    await new Promise<void>((resolve) => child.once("exit", () => resolve()));
  }
  for (const directory of tempDirs.splice(0)) await rm(directory, { recursive: true, force: true });
});

async function startFixture(statePath?: string): Promise<{ child: ReturnType<typeof spawn>; ready: Ready }> {
  const child = spawn(process.execPath, ["--experimental-strip-types", serverPath], {
    env: { ...process.env, NOOIR_FIXTURE_ORIGIN: origin, ...(statePath ? { NOOIR_FIXTURE_STATE: statePath } : {}) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);
  const ready = await new Promise<Ready>((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`Loopback fixture startup timed out: ${output}`)), 15_000);
    child.stdout?.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
      const lineEnd = output.indexOf("\n");
      if (lineEnd < 0) return;
      clearTimeout(timer);
      try { resolve(JSON.parse(output.slice(0, lineEnd)) as Ready); } catch (error) { reject(error); }
    });
    child.stderr?.on("data", (chunk: Buffer) => { output += chunk.toString("utf8"); });
    child.once("exit", (code) => { clearTimeout(timer); reject(new Error(`Loopback fixture exited before ready (${code}): ${output}`)); });
  });
  return { child, ready };
}

function trustedFetch(ready: Ready, requestOrigin = origin, trustCertificate = true): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>(async (resolve, reject) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const headers = new Headers(init?.headers);
    headers.set("Origin", requestOrigin);
    let body: Buffer | undefined;
    if (typeof init?.body === "string") body = Buffer.from(init.body);
    else if (init?.body instanceof Blob) body = Buffer.from(await init.body.arrayBuffer());
    else if (init?.body instanceof ArrayBuffer) body = Buffer.from(init.body);
    else if (init?.body instanceof Uint8Array) body = Buffer.from(init.body);
    if (body && !headers.has("Content-Length")) headers.set("Content-Length", String(body.length));
    const request = httpsRequest(url, { method: init?.method ?? "GET", headers: Object.fromEntries(headers.entries()),
      ...(trustCertificate ? { ca: ready.certPem } : {}) }, (response) => {
      const parts: Buffer[] = [];
      response.on("data", (part: Buffer) => parts.push(part));
      response.on("end", () => {
        const status = response.statusCode ?? 500;
        resolve(new Response(status === 204 ? null : Buffer.concat(parts), { status, headers: response.headers as HeadersInit }));
      });
    });
    request.on("error", reject);
    if (body?.length) request.write(body);
    request.end();
  })) as typeof fetch;
}

async function makeClient(ready: Ready, journalPath: string, fetcher: typeof fetch = trustedFetch(ready)) {
  const privateKey = createPrivateKey(await readFile(`${journalPath}.fixture-p256.pem`));
  return new LoopbackDevelopmentApiClient({ baseUrl: ready.url, websiteOrigin: origin, deviceIdentity: ready.identity,
    deviceKeyId: ready.keyId, pinnedDeviceSpkiBase64: ready.publicKeySpki, fetcher,
    signProof: async (proof) => sign("sha256", Buffer.from(proof), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url") });
}

const requestV1 = (deviceId: string, requestId: string, operationId: string, sinceCursor: string | null, baseRevision: string | null, text: string) => {
  const payload = { text };
  const payloadSha256 = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  return { schema: "nooir.sync.changes.v1", deviceId, requestId, sinceCursor: sinceCursor ?? "0",
    changes: [{ operationId, entity: "annotation", entityId: "fixture-note-v1", mutation: "upsert", baseRevision: baseRevision ?? "0", payloadSha256, payload }] };
};

describe("approved loopback development device API", () => {
  it("refuses insecure or non-loopback API addresses before making any request", () => {
    const options = { websiteOrigin: origin, deviceIdentity: { deviceId: "x", family: "folio-nooir", model: "fixture", boardRevision: "simulated", firmwareVersion: "test", buildId: "test" },
      deviceKeyId: "a".repeat(64), pinnedDeviceSpkiBase64: "AA==", signProof: async () => "synthetic-signature", fetcher: fetch };
    expect(() => new LoopbackDevelopmentApiClient({ ...options, baseUrl: "http://127.0.0.1:9000" })).toThrow(/HTTPS loopback/);
    expect(() => new LoopbackDevelopmentApiClient({ ...options, baseUrl: "https://reader.local" })).toThrow(/HTTPS loopback/);
    expect(() => new LoopbackDevelopmentApiClient({ ...options, baseUrl: "https://127.0.0.1:9000/api/" })).toThrow(/HTTPS loopback/);
  });

  it("uses trusted TLS, explicit pairing, scoped capabilities, durable Sync receipts, conflict retention and revocation", async () => {
    const directory = await mkdtemp(join(tmpdir(), "nooir-loopback-test-")); tempDirs.push(directory);
    const journalPath = join(directory, "sync-journal.json");
    const first = await startFixture(journalPath);
    const sentV1Bodies: Array<{ body: string; bearer: string }> = [];
    const challengeIds: string[] = [];
    const baseFetch = trustedFetch(first.ready);
    const recordingFetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input.toString());
      if (url.pathname === "/api/v1/sync/changes" && typeof init?.body === "string") {
        sentV1Bodies.push({ body: init.body, bearer: new Headers(init.headers).get("Authorization") ?? "" });
      }
      return baseFetch(input, init).then(async (response) => {
        if (url.pathname === "/api/v1/pair/challenges") {
          const challenge = await response.clone().json() as { challengeId?: unknown };
          if (typeof challenge.challengeId === "string") challengeIds.push(challenge.challengeId);
        }
        return response;
      });
    }) as typeof fetch;
    const client = await makeClient(first.ready, journalPath, recordingFetch);
    const malformedChallenge = await trustedFetch(first.ready)(new URL("/api/v1/pair/sessions", first.ready.url), { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ challengeId: "00000000-0000-0000-0000-000000000000", deviceId: first.ready.deviceId,
        identity: first.ready.identity, keyId: first.ready.keyId, origin, signature: "synthetic-signature" }) });
    expect(malformedChallenge.status).toBe(400);
    const paired = await client.pair();
    expect(challengeIds).toHaveLength(1);
    expect(challengeIds[0]).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(paired).toMatchObject({ kind: "paired", simulated: true, identity: { deviceId: first.ready.deviceId } });
    expect(client.state.kind === "paired" && client.state.capabilities.map((capability) => capability.name)).toContain("sync.push");

    const noTrust = trustedFetch(first.ready, origin, false);
    await expect(noTrust(new URL("/api/v1/pair/challenges", first.ready.url), { method: "POST", body: "{}" })).rejects.toThrow();
    const wrongOrigin = await trustedFetch(first.ready, "https://evil.nooir.test")(new URL("/api/v1/pair/challenges", first.ready.url), { method: "POST", body: "{}" });
    expect(wrongOrigin.status).toBe(403);
    const privateNetworkPreflight = await trustedFetch(first.ready)(new URL("/api/v1/sync/changes", first.ready.url), { method: "OPTIONS",
      headers: { "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type", "Access-Control-Request-Private-Network": "true" } });
    expect(privateNetworkPreflight.status).toBe(204);
    expect(privateNetworkPreflight.headers.get("access-control-allow-private-network")).toBe("true");
    const unsafePreflight = await trustedFetch(first.ready)(new URL("/api/v1/files", first.ready.url), { method: "OPTIONS", headers: { "Access-Control-Request-Method": "PATCH" } });
    expect(unsafePreflight.status).toBe(403);
    const unauthorized = await trustedFetch(first.ready)(new URL("/v1/session", first.ready.url));
    expect(unauthorized.status).toBe(401);

    const v1InitialRequest = requestV1(first.ready.deviceId, "a".repeat(32), "b".repeat(32), null, null, "v1 local note");
    const [v1Initial, v1Replay] = await Promise.all([client.sendSyncV1(v1InitialRequest), client.sendSyncV1(v1InitialRequest)]);
    expect(v1Initial).toMatchObject({ schema: "nooir.sync.ack.v1", requestId: "a".repeat(32), results: [{ operationId: "b".repeat(32), status: "applied", entityRevision: "1" }], cursor: "1" });
    expect(v1Replay).toEqual(v1Initial);
    const sent = sentV1Bodies[0]!;
    expect(v1Initial.requestSha256).toBe(createHash("sha256").update(sent.body, "utf8").digest("hex"));
    const whitespaceReplay = await baseFetch(new URL("/api/v1/sync/changes", first.ready.url), { method: "POST",
      headers: { Authorization: sent.bearer, "Content-Type": "application/vnd.nooir.sync.v1+json" }, body: `${sent.body} ` });
    expect(whitespaceReplay.status).toBe(409);
    const snapshot = await client.getSyncV1Snapshot("0", 16);
    expect(snapshot).toMatchObject({ schema: "nooir.sync.snapshot.v1", fromCursor: "0", cursor: "1", hasMore: false,
      changes: [{ entity: "annotation", entityId: "fixture-note-v1", payload: { text: "v1 local note" } }] });
    const v1ConflictRequest = requestV1(first.ready.deviceId, "c".repeat(32), "d".repeat(32), "1", "0", "stale v1 note");
    const v1Conflict = await client.sendSyncV1(v1ConflictRequest);
    expect(v1Conflict).toMatchObject({ results: [{ operationId: "d".repeat(32), status: "conflict", code: "stale-base", entityRevision: "1" }], cursor: "1" });
    const operationReplay = await client.sendSyncV1(requestV1(first.ready.deviceId, "e".repeat(32), "b".repeat(32), "1", "0", "v1 local note"));
    expect(operationReplay).toMatchObject({ results: [{ operationId: "b".repeat(32), status: "replayed", entityRevision: "1" }] });
    await expect(client.sendSyncV1(requestV1(first.ready.deviceId, "f".repeat(32), "b".repeat(32), "1", "0", "changed operation"))).rejects.toThrow(/409/);
    await expect(client.sendSyncV1(requestV1(first.ready.deviceId, "a".repeat(32), "b".repeat(32), null, null, "altered v1 content"))).rejects.toThrow(/409/);

    const fileBytes = new TextEncoder().encode("verified whole-file transfer");
    const fileDigest = createHash("sha256").update(fileBytes).digest("hex");
    const fileReceipt = await client.uploadFile("file-fixture-1", fileBytes);
    expect(fileReceipt).toEqual({ id: "file-fixture-1", bytes: String(fileBytes.length), sha256: fileDigest });
    expect(await client.uploadFile("file-fixture-1", fileBytes)).toEqual(fileReceipt);
    await expect(client.uploadFile("file-fixture-1", new TextEncoder().encode("different bytes"))).rejects.toThrow(/409/);
    const downloaded = await client.downloadFile("file-fixture-1", fileBytes.length, fileDigest);
    expect(new Uint8Array(await downloaded.content.arrayBuffer())).toEqual(fileBytes);
    await expect(client.downloadFile("file-fixture-1", fileBytes.length, "0".repeat(64))).rejects.toThrow(/SHA-256/);


    first.child.kill("SIGTERM");
    await new Promise<void>((resolve) => first.child.once("exit", () => resolve()));
    children.splice(children.indexOf(first.child), 1);
    const restarted = await startFixture(journalPath);
    const resumed = await makeClient(restarted.ready, journalPath);
    await resumed.pair();
    expect(await resumed.uploadFile("file-fixture-1", fileBytes)).toEqual(fileReceipt);
    const persistedFile = await resumed.downloadFile("file-fixture-1", fileBytes.length, fileDigest);
    expect(new Uint8Array(await persistedFile.content.arrayBuffer())).toEqual(fileBytes);
    expect(restarted.ready.deviceId).toBe(first.ready.deviceId);
    expect(restarted.ready.publicKeySpki).toBe(first.ready.publicKeySpki);
    expect(await resumed.sendSyncV1(v1InitialRequest)).toEqual(v1Initial);
    expect(await resumed.getSyncV1Snapshot("0", 16)).toEqual(snapshot);
    await resumed.revoke();
    await expect(resumed.sendSyncV1(v1InitialRequest)).rejects.toThrow(/Pair with the local fixture first/);
  });
});
