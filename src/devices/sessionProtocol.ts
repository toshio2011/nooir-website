/**
 * Website-side draft of the shared session envelope. This validates data only;
 * it does not establish transport trust or implement a firmware endpoint.
 */
export const DEVICE_SESSION_SCHEMA = "nooir-device-session/1" as const;

export type DeviceIdentity = {
  deviceId: string;
  family: string;
  model: string;
  boardRevision: string;
  firmwareVersion: string;
  buildId: string;
};

export type DeviceCapabilityGrant = { name: string; version: number; maxPageSize?: number; maxBytes?: number };
export type PairingChallenge = { challengeId: string; nonce: string; expiresAt: number };
export type DeviceSessionEnvelope = {
  schema: typeof DEVICE_SESSION_SCHEMA;
  apiVersion: string;
  origin: string;
  identity: DeviceIdentity;
  proof: { challengeId: string; keyId: string; signature: string };
  authorization: { sessionId: string; expiresAt: number; capabilities: readonly DeviceCapabilityGrant[] };
};

export type SessionTransportTrust = "owner-approved" | "development-fixture" | "mock" | "legacy-insecure";

/** Only a future Master-approved transport may claim owner-approved trust. */
export interface SessionTransport {
  readonly trust: SessionTransportTrust;
  readonly simulated: boolean;
  requestPairingChallenge(): Promise<PairingChallenge>;
  completePairing(challenge: PairingChallenge): Promise<unknown>;
}

export interface SessionProofVerifier {
  verify(envelope: DeviceSessionEnvelope, challenge: PairingChallenge): Promise<boolean>;
}

export type SessionState =
  | { kind: "unpaired" }
  | { kind: "pairing"; challengeExpiresAt: number }
  | { kind: "paired"; simulated: boolean; identity: DeviceIdentity; expiresAt: number; capabilities: readonly DeviceCapabilityGrant[] }
  | { kind: "disconnected"; identity?: DeviceIdentity; reason: "connection-lost" | "session-expired" }
  | { kind: "forgotten" };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const boundedText = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
const validCapabilityName = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*){1,4}$/.test(value) && value.length <= 80;

function requireRecord(value: unknown, message: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(message);
  return value;
}

function requireText(value: unknown, field: string, max: number): string {
  if (!boundedText(value, max)) throw new Error(`Device session ${field} is invalid.`);
  return value;
}

/** Strictly parses the draft envelope; unknown fields fail closed. */
export function parseDeviceSessionEnvelope(value: unknown): DeviceSessionEnvelope {
  const root = requireRecord(value, "Device session response must be an object.");
  if (Object.keys(root).sort().join(",") !== "apiVersion,authorization,identity,origin,proof,schema") throw new Error("Device session has missing or unsupported fields.");
  if (root.schema !== DEVICE_SESSION_SCHEMA) throw new Error("Device session schema version is unsupported.");
  const identity = requireRecord(root.identity, "Device identity is missing.");
  if (Object.keys(identity).sort().join(",") !== "boardRevision,buildId,deviceId,family,firmwareVersion,model") throw new Error("Device identity has missing or unsupported fields.");
  const proof = requireRecord(root.proof, "Device pairing proof is missing.");
  if (Object.keys(proof).sort().join(",") !== "challengeId,keyId,signature") throw new Error("Device pairing proof has missing or unsupported fields.");
  const authorization = requireRecord(root.authorization, "Device authorization is missing.");
  if (Object.keys(authorization).sort().join(",") !== "capabilities,expiresAt,sessionId" || !Array.isArray(authorization.capabilities)) throw new Error("Device authorization has missing or unsupported fields.");
  if (!Array.isArray(authorization.capabilities) || authorization.capabilities.length > 128) throw new Error("Device session has too many capabilities.");
  const capabilities: DeviceCapabilityGrant[] = authorization.capabilities.map((raw) => {
    const cap = requireRecord(raw, "Device capability must be an object.");
    if (Object.keys(cap).some((key) => !["name", "version", "maxPageSize", "maxBytes"].includes(key)) || !validCapabilityName(cap.name) ||
      !Number.isSafeInteger(cap.version) || Number(cap.version) < 1 ||
      (cap.maxPageSize !== undefined && (!Number.isSafeInteger(cap.maxPageSize) || Number(cap.maxPageSize) < 1 || Number(cap.maxPageSize) > 500)) ||
      (cap.maxBytes !== undefined && (!Number.isSafeInteger(cap.maxBytes) || Number(cap.maxBytes) < 1 || Number(cap.maxBytes) > 1024 * 1024 * 1024))) {
      throw new Error("Device capability has an invalid name, version or bound.");
    }
    return { name: cap.name, version: Number(cap.version), ...(cap.maxPageSize === undefined ? {} : { maxPageSize: Number(cap.maxPageSize) }), ...(cap.maxBytes === undefined ? {} : { maxBytes: Number(cap.maxBytes) }) };
  });
  if (new Set(capabilities.map((cap) => cap.name)).size !== capabilities.length) throw new Error("Device session repeats a capability.");
  if (!Number.isSafeInteger(authorization.expiresAt) || Number(authorization.expiresAt) <= 0) throw new Error("Device authorization expiry is invalid.");
  return {
    schema: DEVICE_SESSION_SCHEMA,
    apiVersion: requireText(root.apiVersion, "API version", 32),
    origin: requireText(root.origin, "origin", 256),
    identity: {
      deviceId: requireText(identity.deviceId, "device ID", 128),
      family: requireText(identity.family, "firmware family", 48),
      model: requireText(identity.model, "model", 48),
      boardRevision: requireText(identity.boardRevision, "board revision", 48),
      firmwareVersion: requireText(identity.firmwareVersion, "firmware version", 48),
      buildId: requireText(identity.buildId, "build ID", 96),
    },
    proof: {
      challengeId: requireText(proof.challengeId, "challenge ID", 128),
      keyId: requireText(proof.keyId, "proof key ID", 128),
      signature: requireText(proof.signature, "proof", 2048),
    },
    authorization: { sessionId: requireText(authorization.sessionId, "session ID", 128), expiresAt: Number(authorization.expiresAt), capabilities },
  };
}

/** Draft client state machine. No token is persisted and no transport is supplied here. */
export class DeviceSessionClient {
  private readonly transport: SessionTransport;
  private readonly proofVerifier: SessionProofVerifier;
  private readonly expectedOrigin: string;
  private readonly now: () => number;
  private current: SessionState = { kind: "unpaired" };
  private generation = 0;
  private readonly usedChallengeIds = new Set<string>();

  constructor(
    transport: SessionTransport,
    proofVerifier: SessionProofVerifier,
    expectedOrigin: string,
    now: () => number = Date.now,
  ) {
    this.transport = transport;
    this.proofVerifier = proofVerifier;
    this.expectedOrigin = expectedOrigin;
    this.now = now;
  }

  get state(): SessionState { return this.current; }

  async pair(): Promise<SessionState> {
    if (this.transport.trust === "legacy-insecure") throw new Error("Legacy HTTP/WebSocket connections cannot establish a trusted device session.");
    if (this.transport.trust === "development-fixture" && !this.transport.simulated) throw new Error("A development fixture must be explicitly marked simulated.");
    if (this.transport.trust === "mock" && !this.transport.simulated) throw new Error("Mock transport must be explicitly marked simulated.");
    if (this.current.kind === "forgotten") throw new Error("This local pairing was forgotten; clear it before pairing again.");
    const previousIdentity = this.current.kind === "paired" || this.current.kind === "disconnected" ? this.current.identity : undefined;
    this.current = previousIdentity ? { kind: "disconnected", identity: previousIdentity, reason: "connection-lost" } : { kind: "unpaired" };
    const generation = ++this.generation;
    try {
      const challenge = await this.transport.requestPairingChallenge();
      if (!boundedText(challenge.challengeId, 128) || !boundedText(challenge.nonce, 256) || !Number.isSafeInteger(challenge.expiresAt) || challenge.expiresAt <= this.now() || this.usedChallengeIds.has(challenge.challengeId)) {
        throw new Error("Pairing challenge is invalid, expired or reused.");
      }
      this.usedChallengeIds.add(challenge.challengeId);
      this.current = { kind: "pairing", challengeExpiresAt: challenge.expiresAt };
      const envelope = parseDeviceSessionEnvelope(await this.transport.completePairing(challenge));
      if (generation !== this.generation) throw new Error("Pairing was superseded by a newer connection attempt.");
      if (this.now() >= challenge.expiresAt || envelope.proof.challengeId !== challenge.challengeId) throw new Error("Pairing challenge expired or did not match the device proof.");
      if (envelope.origin !== this.expectedOrigin) throw new Error("Device proof is bound to a different website origin.");
      if (envelope.authorization.expiresAt <= this.now()) throw new Error("Device authorization has expired.");
      if (this.transport.trust !== "mock" && !await this.proofVerifier.verify(envelope, challenge)) throw new Error("Device identity proof could not be verified.");
      this.current = { kind: "paired", simulated: this.transport.simulated, identity: envelope.identity, expiresAt: envelope.authorization.expiresAt, capabilities: envelope.authorization.capabilities };
      return this.current;
    } catch (error) {
      if (generation === this.generation && this.current.kind === "pairing") this.current = { kind: "disconnected", reason: "connection-lost" };
      throw error;
    }
  }

  /** A reconnect always requires a fresh challenge and proof; cached grants are never restored. */
  connectionLost(): void {
    this.generation++;
    const identity = this.current.kind === "paired" || this.current.kind === "disconnected" ? this.current.identity : undefined;
    this.current = { kind: "disconnected", ...(identity ? { identity } : {}), reason: "connection-lost" };
  }

  forgetPairing(): void {
    this.generation++;
    this.current = { kind: "forgotten" };
  }

  clearRevocation(): void { this.current = { kind: "unpaired" }; }

  authorize(capability: string, now = this.now()): boolean {
    if (this.current.kind !== "paired") return false;
    if (now >= this.current.expiresAt) {
      this.current = { kind: "disconnected", identity: this.current.identity, reason: "session-expired" };
      return false;
    }
    return this.current.capabilities.some((grant) => grant.name === capability);
  }
}
