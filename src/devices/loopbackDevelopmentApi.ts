/** Development-only HTTPS loopback client. It is not used by the production companion UI. */
import { canonicalJson, parseJsonNoDuplicateKeys } from "./canonicalJson";
import { DeviceSessionClient, parseDeviceSessionEnvelope, type DeviceSessionEnvelope, type PairingChallenge, type SessionTransport } from "./sessionProtocol";
import { parseSyncRequest, parseSyncResponse, type SyncResponse } from "./syncProtocol";
import { parseSyncV1Response, parseSyncV1Snapshot, prepareSyncV1Request, type SyncV1Response, type SyncV1SnapshotPage } from "./syncV1Protocol";

const MAX_API_RESPONSE_BYTES = 256 * 1024;
type FetchLike = typeof fetch;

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
  private pairingCode = "";
  private token: string | null = null;
  private pendingToken: string | null = null;

  constructor(private readonly baseUrl: URL, private readonly fetcher: FetchLike) {}

  setPairingCode(code: string): void {
    if (!/^\d{6}$/.test(code)) throw new Error("Enter the six-digit code shown by this local development fixture.");
    this.pairingCode = code;
  }

  activateVerifiedSession(token: string): void {
    this.token = token;
    this.pendingToken = null;
  }

  get pendingSessionToken(): string | null { return this.pendingToken; }
  clearSession(): void { this.token = null; this.pendingToken = null; this.pairingCode = ""; }

  private async request(path: string, init: RequestInit = {}, authenticated = false): Promise<unknown> {
    const headers = new Headers(init.headers);
    if (authenticated) {
      if (!this.token) throw new Error("Pair with the development fixture before requesting a capability.");
      headers.set("Authorization", `Bearer ${this.token}`);
    }
    if (init.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const response = await this.fetcher(new URL(path, this.baseUrl), { ...init, headers, credentials: "omit", cache: "no-store", redirect: "error", signal: init.signal ?? AbortSignal.timeout(5_000) });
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
    const raw = await this.request("/v1/challenge");
    if (!exactRecord(raw, ["challengeId", "nonce", "expiresAt"]) || typeof raw.challengeId !== "string" || typeof raw.nonce !== "string" || !Number.isSafeInteger(raw.expiresAt)) {
      throw new Error("Loopback fixture returned an invalid pairing challenge.");
    }
    return { challengeId: raw.challengeId, nonce: raw.nonce, expiresAt: Number(raw.expiresAt) };
  }

  async completePairing(challenge: PairingChallenge): Promise<unknown> {
    const code = this.pairingCode;
    this.pairingCode = "";
    const raw = await this.request("/v1/pair", { method: "POST", body: JSON.stringify({ challengeId: challenge.challengeId, pairingCode: code }) });
    const envelope = parseDeviceSessionEnvelope(raw);
    this.pendingToken = envelope.authorization.sessionId;
    return envelope;
  }

  async sendSync(request: unknown, deviceId: string): Promise<SyncResponse> {
    if (!this.token) throw new Error("Pair with the development fixture before requesting Sync.");
    const checked = parseSyncRequest(request);
    if (checked.deviceId !== deviceId) throw new Error("Sync request device identity does not match the paired fixture.");
    const raw = await this.request("/v1/sync", { method: "POST", body: canonicalJson(checked) }, true);
    return parseSyncResponse(raw, checked);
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

  async revoke(): Promise<void> {
    if (this.token) await this.request("/v1/session", { method: "DELETE" }, true);
    this.clearSession();
  }
}

/** Requires an explicit six-digit fixture code and an out-of-band pinned P-256 SPKI. */
export class LoopbackDevelopmentApiClient {
  private readonly transport: LoopbackSessionTransport;
  private readonly sessions: DeviceSessionClient;

  constructor(options: { baseUrl: string; websiteOrigin: string; pinnedDeviceSpkiBase64: string; fetcher?: FetchLike; now?: () => number }) {
    const baseUrl = assertLoopbackUrl(options.baseUrl);
    const expectedOrigin = new URL(options.websiteOrigin).origin;
    if (expectedOrigin !== options.websiteOrigin || !options.websiteOrigin.startsWith("https://")) throw new Error("Development API website origin must be an exact HTTPS origin.");
    const fetcher = options.fetcher ?? fetch;
    this.transport = new LoopbackSessionTransport(baseUrl, fetcher);
    const pinnedSpki = Uint8Array.from(atob(options.pinnedDeviceSpkiBase64), (character) => character.charCodeAt(0));
    if (pinnedSpki.length < 64 || pinnedSpki.length > 256) throw new Error("Pinned development device identity key is malformed.");
    this.sessions = new DeviceSessionClient(this.transport, {
      verify: async (envelope: DeviceSessionEnvelope, challenge: PairingChallenge) => {
        const keyId = await sha256Hex(pinnedSpki);
        if (envelope.proof.keyId !== keyId || envelope.proof.challengeId !== challenge.challengeId || envelope.origin !== expectedOrigin || !this.transportPendingMatches(envelope)) return false;
        const spkiBuffer = new Uint8Array(pinnedSpki.byteLength);
        spkiBuffer.set(pinnedSpki);
        const publicKey = await crypto.subtle.importKey("spki", spkiBuffer.buffer, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
        const message = canonicalJson({ domain: "nooir-device-session-proof/1", challengeId: challenge.challengeId, nonce: challenge.nonce,
          origin: expectedOrigin, identity: envelope.identity, authorization: envelope.authorization });
        const signature = Uint8Array.from(atob(envelope.proof.signature.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));
        const valid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, signature, new TextEncoder().encode(message));
        if (valid) this.transport.activateVerifiedSession(envelope.authorization.sessionId);
        return valid;
      },
    }, expectedOrigin, options.now);
  }

  private transportPendingMatches(envelope: DeviceSessionEnvelope): boolean { return this.transport.pendingSessionToken === envelope.authorization.sessionId; }

  get state() { return this.sessions.state; }

  async pair(pairingCode: string) {
    this.transport.setPairingCode(pairingCode);
    return this.sessions.pair();
  }

  connectionLost(): void { this.transport.clearSession(); this.sessions.connectionLost(); }
  async revoke(): Promise<void> {
    await this.transport.revoke();
    this.sessions.forgetPairing();
    this.sessions.clearRevocation();
  }
  async sendSync(request: unknown): Promise<SyncResponse> {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("sync.write")) throw new Error("Pair with the local fixture first.");
    return this.transport.sendSync(request, state.identity.deviceId);
  }
  async sendSyncV1(request: unknown): Promise<SyncV1Response> {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("sync.write")) throw new Error("Pair with the local fixture first.");
    return this.transport.sendSyncV1(request, state.identity.deviceId);
  }
  async getSyncV1Snapshot(cursor: string, limit = 16): Promise<SyncV1SnapshotPage> {
    const state = this.sessions.state;
    if (state.kind !== "paired" || !this.sessions.authorize("sync.read")) throw new Error("Pair with the local fixture first.");
    return this.transport.getSyncV1Snapshot(cursor, limit);
  }
}
