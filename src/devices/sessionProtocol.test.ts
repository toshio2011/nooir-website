import { describe, expect, it, vi } from "vitest";
import { DeviceSessionClient, DEVICE_SESSION_SCHEMA, parseDeviceSessionEnvelope, type PairingChallenge, type SessionTransport } from "./sessionProtocol";

const challenge: PairingChallenge = { challengeId: "challenge-01", nonce: "synthetic-nonce", expiresAt: 20_000 };
const envelope = (overrides: Record<string, unknown> = {}) => ({
  schema: DEVICE_SESSION_SCHEMA,
  apiVersion: "1.0",
  origin: "https://nooir.example",
  identity: { deviceId: "fixture-id", family: "folio-nooir", model: "x4", boardRevision: "fixture-board", firmwareVersion: "1.6.8-dev", buildId: "fixture-build" },
  proof: { challengeId: challenge.challengeId, keyId: "fixture-key", signature: "synthetic-only" },
  authorization: { sessionId: "fixture-session", expiresAt: 15_000, capabilities: [{ name: "files.list", version: 1, maxPageSize: 40 }] },
  ...overrides,
});

function mockTransport(response: unknown, trust: SessionTransport["trust"] = "mock", simulated = true): SessionTransport {
  return { trust, simulated, requestPairingChallenge: vi.fn(async () => challenge), completePairing: vi.fn(async () => response) };
}

describe("draft device session protocol", () => {
  it("strictly parses bounded identity and capability data", () => {
    expect(parseDeviceSessionEnvelope(envelope()).identity.model).toBe("x4");
    expect(() => parseDeviceSessionEnvelope(envelope({ surprise: true }))).toThrow(/unsupported fields/);
    expect(() => parseDeviceSessionEnvelope(envelope({ authorization: { sessionId: "s", expiresAt: 1, capabilities: [{ name: "files.list", version: 1 }, { name: "files.list", version: 1 }] } }))).toThrow(/repeats/);
    expect(() => parseDeviceSessionEnvelope(envelope({ authorization: { sessionId: "s", expiresAt: 1, capabilities: [{ name: "files.write", version: 1, maxBytes: Number.MAX_SAFE_INTEGER }] } }))).toThrow(/bound/);
  });

  it("pairs only through explicit mock or owner-approved transport and scopes authorization", async () => {
    const transport = mockTransport(envelope());
    const client = new DeviceSessionClient(transport, { verify: vi.fn(async () => true) }, "https://nooir.example", () => 10_000);
    const paired = await client.pair();
    expect(paired).toMatchObject({ kind: "paired", simulated: true, identity: { deviceId: "fixture-id" } });
    expect(client.authorize("files.list")).toBe(true);
    expect(client.authorize("files.write")).toBe(false);
  });

  it("rejects legacy insecure transport before requesting a challenge", async () => {
    const transport = mockTransport(envelope(), "legacy-insecure", false);
    const client = new DeviceSessionClient(transport, { verify: vi.fn(async () => true) }, "https://nooir.example");
    await expect(client.pair()).rejects.toThrow(/Legacy HTTP\/WebSocket/);
    expect(transport.requestPairingChallenge).not.toHaveBeenCalled();
  });

  it("rejects origin mismatch, expired challenge, and unverified owner-approved proof", async () => {
    const originClient = new DeviceSessionClient(mockTransport(envelope({ origin: "https://other.example" })), { verify: vi.fn(async () => true) }, "https://nooir.example", () => 10_000);
    await expect(originClient.pair()).rejects.toThrow(/different website origin/);
    const proofClient = new DeviceSessionClient(mockTransport(envelope(), "owner-approved", false), { verify: vi.fn(async () => false) }, "https://nooir.example", () => 10_000);
    await expect(proofClient.pair()).rejects.toThrow(/could not be verified/);
    const expiredClient = new DeviceSessionClient(mockTransport(envelope()), { verify: vi.fn(async () => true) }, "https://nooir.example", () => 20_000);
    await expect(expiredClient.pair()).rejects.toThrow(/expired/);
  });

  it("does not restore grants after connection loss and expires capabilities", async () => {
    let now = 10_000;
    let attempt = 0;
    const secondChallenge = { ...challenge, challengeId: "challenge-02" };
    const transport: SessionTransport = {
      trust: "mock", simulated: true,
      requestPairingChallenge: vi.fn(async () => ++attempt === 1 ? challenge : secondChallenge),
      completePairing: vi.fn(async (next) => envelope({ proof: { challengeId: next.challengeId, keyId: "fixture-key", signature: "synthetic-only" } })),
    };
    const client = new DeviceSessionClient(transport, { verify: vi.fn(async () => true) }, "https://nooir.example", () => now);
    await client.pair();
    client.connectionLost();
    expect(client.state.kind).toBe("disconnected");
    expect(client.authorize("files.list")).toBe(false);
    await client.pair();
    now = 15_000;
    expect(client.authorize("files.list")).toBe(false);
    expect(client.state).toMatchObject({ kind: "disconnected", reason: "session-expired" });
  });

  it("keeps local forget/revocation terminal until explicitly cleared", async () => {
    const client = new DeviceSessionClient(mockTransport(envelope()), { verify: vi.fn(async () => true) }, "https://nooir.example", () => 10_000);
    client.forgetPairing();
    await expect(client.pair()).rejects.toThrow(/forgotten/);
    client.clearRevocation();
    expect((await client.pair()).kind).toBe("paired");
  });

  it("does not reuse a pairing challenge and clears grants while reconnecting", async () => {
    const transport = mockTransport(envelope());
    const client = new DeviceSessionClient(transport, { verify: vi.fn(async () => true) }, "https://nooir.example", () => 10_000);
    await client.pair();
    await expect(client.pair()).rejects.toThrow(/reused/);
    expect(client.authorize("files.list")).toBe(false);
  });
});
