/** Development-only HTTPS loopback client. It is not used by the production companion UI. */
import { canonicalJson, parseJsonNoDuplicateKeys } from "./canonicalJson";
import { DeviceSessionClient, parseDeviceSessionEnvelope, type DeviceSessionEnvelope, type DeviceIdentity, type PairingChallenge, type SessionTransport } from "./sessionProtocol";
import { parseSyncV1Response, parseSyncV1Snapshot, prepareSyncV1Request, type SyncV1Response, type SyncV1SnapshotPage } from "./syncV1Protocol";

const MAX_API_RESPONSE_BYTES = 256 * 1024;
const MAX_DEVELOPMENT_FILE_BYTES = 1024 * 1024;
type FetchLike = typeof fetch;
type PairingSigner = (canonicalProof: string) => Promise<string>;

function exactRecord(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function assertLoopbackUrl(input: string): URL {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.hostname !== "127.0.0.1" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("The development device API must use a clean HTTPS loopback URL.");
  }
  return url;
}

class LoopbackSessionTransport implements SessionTransport {
  readonly trust = "development-fixture" as const;
  readonly simulated = true;
  private token: string | null = null;
  private pendingToken: string | null = null;
  private responseAuthorization: string | null = null;

  constructor(private readonly baseUrl: URL, private readonly fetcher: FetchLike, private readonly websiteOrigin: string,
    private readonly identity: DeviceIdentity, private readonly keyId: string, private readonly signProof: PairingSigner) {}

  activateVerifiedSession(token: string): void {
    this.token = token;
    this.pendingToken = null;
  }

  get pendingSessionToken(): string | null { return this.pendingToken; }
  clearSession(): void { this.token = null; this.pendingToken = null; this.responseAuthorization = null; }

  private async request(path: string, init: RequestInit = {}, authenticated = false): Promise<unknown> {
    const headers = new Headers(init.headers);
    if (authenticated) {
      if (!this.token) throw new Error("Pair with the development fixture before requesting a capability.");
      headers.set("Authorization", `Bearer ${this.token}`);
    }
    if (init.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    this.responseAuthorization = null;
    const response = await this.fetcher(new URL(path, this.baseUrl), { ...init, headers, credentials: "omit", cache: "no-store", redirect: "error", signal: init.signal ?? AbortSignal.timeout(5_000) });
    this.responseAuthorization = response.headers.get("authorization");
    if (!response.ok) throw new Error(`Development device API request failed (${response.status}).`);
    const declaredLength = response.headers.get("content-length");
    if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_API_RESPONSE_BYTES)) throw new Error("Development device API response exceeds its size limit.");
    const parts: Uint8Array[] = [];
    let size = 0;
    if (response.body) {
      const reader = response.body.getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_API_RESPONSE_BYTES) { await reader.cancel(); throw new Error("Development device API response exceeds its size limit."); }
          parts.push(value);
        }
      } finally { reader.releaseLock(); }
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    if (response.status === 204 || bytes.length === 0) return null;
    return parseJsonNoDuplicateKeys(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  }

  async requestPairingChallenge(): Promise<PairingChallenge> {
    const raw = await this.request("/api/v1/pair/challenges", { method: "POST", body: "{}" });
    if (!exactRecord(raw, ["challengeId", "nonce", "expiresAt"]) || typeof raw.challengeId !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(raw.challengeId) ||
        typeof raw.nonce !== "string" || !Number.isSafeInteger(raw.expiresAt)) {
      throw new Error("Loopback fixture returned an invalid pairing challenge.");
    }
    return { challengeId: raw.challengeId, nonce: raw.nonce, expiresAt: Number(raw.expiresAt) };
  }

  async completePairing(challenge: PairingChallenge): Promise<unknown> {
    const proof = canonicalJson({ challengeId: challenge.challengeId, identity: this.identity, keyId: this.keyId,
      nonce: challenge.nonce, origin: this.websiteOrigin, schema: "nooir-pairing-proof/1" });
    const signature = await this.signProof(proof);
    if (!/^[A-Za-z0-9_-]{8,108}$/.test(signature)) throw new Error("Development device signer returned an invalid pairing proof.");
    const raw = await this.request("/api/v1/pair/sessions", { method: "POST", body: canonicalJson({ challengeId: challenge.challengeId,
      deviceId: this.identity.deviceId, identity: this.identity, keyId: this.keyId, origin: this.websiteOrigin, signature }) });
    const envelope = parseDeviceSessionEnvelope(raw);
    const bearer = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(this.responseAuthorization ?? "")?.[1];
    if (!bearer || bearer !== envelope.authorization.sessionId) throw new Error("Development fixture omitted the matching scoped bearer response header.");
    this.pendingToken = bearer;
    return envelope;
  }

  async sendSyncV1(request: unknown, deviceId: string): Promise<SyncV1Response> {
    if (!this.token) throw new Error("Pair with the development fixture before requesting Sync v1.");
    const prepared = await prepareSyncV1Request(request);
    if (prepared.request.deviceId !== deviceId) throw new Error("Sync v1 device identity does not match the paired fixture.");
    const raw = await this.request("/api/v1/sync/changes", { method: "POST", body: prepared.body,
      headers: { "Content-Type": "application/vnd.nooir.sync.v1+json" } }, true);
    return parseSyncV1Response(raw, prepared.request, prepared.bodySha256);
  }

  async getSyncV1Snapshot(cursor: string, limit: number): Promise<SyncV1SnapshotPage> {
    if (!this.token) throw new Error("Pair with the development fixture before requesting Sync v1 snapshot data.");
    if (!/^(0|[1-9]\d{0,19})$/.test(cursor) || BigInt(cursor) > 18_446_744_073_709_551_615n || !Number.isInteger(limit) || limit < 1 || limit > 16) {
      throw new Error("Sync v1 snapshot cursor or page limit is invalid.");
    }
    const query = new URLSearchParams({ cursor, limit: String(limit) });
    const raw = await this.request(`/api/v1/sync/snapshot?${query.toString()}`, { headers: { Accept: "application/vnd.nooir.sync.v1+json" } }, true);
    return parseSyncV1Snapshot(raw, cursor, limit);
  }

  async uploadFile(fileId: string, source: Blob | ArrayBuffer | Uint8Array): Promise<{ id: string; bytes: string; sha256: string }> {
    if (!this.token) throw new Error("Pair with the development fixture before transferring a file.");
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(fileId)) throw new Error("Development upload ID is invalid.");
    const content = source instanceof Blob ? source : new Blob([source instanceof Uint8Array ? source.slice().buffer : source], { type: "application/octet-stream" });
    if (!content.size || content.size > MAX_DEVELOPMENT_FILE_BYTES) throw new Error("Development fixture file exceeds its 1 MiB test bound.");
    const bytes = new Uint8Array(await content.arrayBuffer());
    const sha256 = await sha256Hex(bytes);
    const raw = await this.request(`/api/v1/files?id=${encodeURIComponent(fileId)}`, { method: "PUT", body: content,
      headers: { "Content-Type": "application/octet-stream", "X-Nooir-Sha256": sha256,
        Accept: "application/vnd.nooir.sync.v1+json" } }, true);
    if (!exactRecord(raw, ["schema", "id", "bytes", "sha256"]) || raw.schema !== "nooir.files.ack.v1" || raw.id !== fileId ||
        raw.bytes !== String(bytes.byteLength) || raw.sha256 !== sha256) throw new Error("File upload receipt does not match the exact file bytes.");
    return { id: fileId, bytes: raw.bytes, sha256: raw.sha256 };
  }

  async downloadFile(fileId: string, expectedBytes: number, expectedSha256: string): Promise<{ bytes: string; sha256: string; content: Blob }> {
    if (!this.token) throw new Error("Pair with the development fixture before transferring a file.");
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(fileId)) throw new Error("Development file ID is invalid.");
    if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 1 || expectedBytes > MAX_DEVELOPMENT_FILE_BYTES || !/^[a-f0-9]{64}$/.test(expectedSha256)) {
      throw new Error("Expected development file length or digest is invalid.");
    }
    const response = await this.fetcher(new URL(`/api/v1/files?id=${encodeURIComponent(fileId)}`, this.baseUrl), {
      headers: { Authorization: `Bearer ${this.token}`, Accept: "application/octet-stream" },
      credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Development file download failed (${response.status}).`);
    if (response.headers.get("content-type") !== "application/octet-stream") throw new Error("Development file download has an invalid media type.");
    const declared = response.headers.get("content-length");
    if (declared !== String(expectedBytes)) throw new Error("Development file length does not match the expected transfer metadata.");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Development file response has no body.");
    const parts: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > expectedBytes || size > MAX_DEVELOPMENT_FILE_BYTES) { await reader.cancel(); throw new Error("Development file exceeds its declared size."); }
        parts.push(value);
      }
    } finally { reader.releaseLock(); }
    if (size !== expectedBytes) throw new Error("Development file length does not match its metadata.");
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
    if (await sha256Hex(bytes) !== expectedSha256) throw new Error("Development file SHA-256 does not match its metadata.");
    return { bytes: String(size), sha256: expectedSha256, content: new Blob([bytes], { type: "application/octet-stream" }) };
  }

  async revoke(): Promise<void> {
    if (this.token) await this.request("/v1/session", { method: "DELETE" }, true);
    this.clearSession();
  }
}

/** Requires an explicit six-digit fixture code and an out-of-band pinned P-256 SPKI. */
export class LoopbackDevelopmentApiClient {
  private readonly transport: LoopbackSessionTransport;
  private readonly sessions: DeviceSessionClient;

  constructor(options: { baseUrl: string; websiteOrigin: string; deviceIdentity: DeviceIdentity; deviceKeyId: string; pinnedDeviceSpkiBase64: string;
    signProof: PairingSigner; fetcher?: FetchLike; now?: () => number }) {
    const baseUrl = assertLoopbackUrl(options.baseUrl);
    const expectedOrigin = new URL(options.websiteOrigin).origin;
    if (expectedOrigin !== options.websiteOrigin || !options.websiteOrigin.startsWith("https://")) throw new Error("Development API website origin must be an exact HTTPS origin.");
    const fetcher = options.fetcher ?? fetch;
    const pinnedSpki = Uint8Array.from(atob(options.pinnedDeviceSpkiBase64), (character) => character.charCodeAt(0));
    if (pinnedSpki.length < 64 || pinnedSpki.length > 256 || !/^[a-f0-9]{64}$/.test(options.deviceKeyId)) throw new Error("Pinned development device identity key is malformed.");
    const keyId = options.deviceKeyId;
    this.transport = new LoopbackSessionTransport(baseUrl, fetcher, expectedOrigin, options.deviceIdentity, keyId, options.signProof);
    this.sessions = new DeviceSessionClient(this.transport, {
      verify: async (envelope: DeviceSessionEnvelope, challenge: PairingChallenge) => {
        const keyId = await sha256Hex(pinnedSpki);
        if (keyId !== options.deviceKeyId || canonicalJson(envelope.identity) !== canonicalJson(options.deviceIdentity) ||
            envelope.proof.keyId !== keyId || envelope.proof.challengeId !== challenge.challengeId || envelope.origin !== expectedOrigin || !this.transportPendingMatches(envelope)) return false;
        const spkiBuffer = new Uint8Array(pinnedSpki.byteLength);
        spkiBuffer.set(pinnedSpki);
        const publicKey = await crypto.subtle.importKey("spki", spkiBuffer.buffer, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
        const message = canonicalJson({ challengeId: challenge.challengeId, identity: envelope.identity, keyId: envelope.proof.keyId,
          nonce: challenge.nonce, origin: expectedOrigin, schema: "nooir-pairing-proof/1" });
        const signature = Uint8Array.from(atob(envelope.proof.signature.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));
        const valid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, signature, new TextEncoder().encode(message));
        if (valid) this.transport.activateVerifiedSession(envelope.authorization.sessionId);
        return valid;
      },
    }, expectedOrigin, options.now);
  }

  private transportPendingMatches(envelope: DeviceSessionEnvelope): boolean { return this.transport.pendingSessionToken === envelope.authorization.sessionId; }

  get state() { return this.sessions.state; }

  async pair() {
    return this.sessions.pair();
  }

  connectionLost(): void { this.transport.clearSession(); this.sessions.connectionLost(); }
  async revoke(): Promise<void> {
    await this.transport.revoke();
    this.sessions.forgetPairing();
    this.sessions.clearRevocation();
  }
  async sendSyncV1(request: unknown): Promise<SyncV1Response> {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("sync.push")) throw new Error("Pair with the local fixture first.");
    return this.transport.sendSyncV1(request, state.identity.deviceId);
  }
  async getSyncV1Snapshot(cursor: string, limit = 16): Promise<SyncV1SnapshotPage> {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("sync.pull")) throw new Error("Pair with the local fixture first.");
    return this.transport.getSyncV1Snapshot(cursor, limit);
  }
  async uploadFile(fileId: string, content: Blob | ArrayBuffer | Uint8Array) {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("files.write")) throw new Error("Pair with the local fixture first.");
    return this.transport.uploadFile(fileId, content);
  }
  async downloadFile(fileId: string, expectedBytes: number, expectedSha256: string) {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("files.read")) throw new Error("Pair with the local fixture first.");
    return this.transport.downloadFile(fileId, expectedBytes, expectedSha256);
  }
}
