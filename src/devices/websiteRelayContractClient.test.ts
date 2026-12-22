import { describe, expect, it } from "vitest";
import { WebsiteRelayContractClient } from "./websiteRelayContractClient";

const origin = "https://nooir.example";
const deviceId = "fixture-x4";
const hash = "a".repeat(64);
const response = (value: unknown) => new Response(JSON.stringify(value), { status: 200, headers: { "content-type": "application/json" } });

describe("Website relay contract client (synthetic session fixtures)", () => {
  it("stays disabled until explicitly enabled and requires a same-origin HTTPS base", () => {
    expect(() => new WebsiteRelayContractClient({ baseUrl: origin })).toThrow(/disabled pending owner acceptance/);
    expect(() => new WebsiteRelayContractClient({ baseUrl: "http://nooir.example", enabled: true })).toThrow(/HTTPS origin/);
  });

  it("creates a validated file grant with the Website session and no device bearer", async () => {
    let observed: { url: string; init?: RequestInit } | undefined;
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (input, init) => {
      observed = { url: input.toString(), init };
      return response({ schema: "nooir.file-grant.v1", grantId: "grant-1", fileId: "book-1", deviceId,
        operation: "download_to_device", path: "/Books", filename: "example.epub", overwrite: false,
        expiresAt: "2030-01-01T00:00:00Z", bytes: 12, sha256: hash });
    }) as typeof fetch });
    const grant = await client.createFileGrant(deviceId, { operation: "download_to_device", fileId: "book-1", path: "/Books", filename: "example.epub", overwrite: false });
    expect(grant.grantId).toBe("grant-1");
    expect(observed?.url).toBe(`${origin}/api/v1/file-grants`);
    expect(observed?.init?.credentials).toBe("same-origin");
    expect(new Headers(observed?.init?.headers).has("Authorization")).toBe(false);
    expect(observed?.init?.body).toContain('"schema":"nooir.file-grant.request.v1"');
  });

  it("rejects unsafe grant paths and mismatched file receipts", async () => {
    const makeClient = (fetcher: typeof fetch) => new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher });
    const fetcher = (async () => response({ schema: "nooir.file-grant.v1", grantId: "grant-1", fileId: "another-file", deviceId,
      operation: "download_to_device", path: "/Books", filename: "example.epub", overwrite: false, expiresAt: "2030-01-01T00:00:00Z" })) as typeof fetch;
    const client = makeClient(fetcher);
    await expect(client.createFileGrant(deviceId, { operation: "download_to_device", fileId: "book-1", path: "/Books/../private", filename: "a.epub", overwrite: false })).rejects.toThrow(/normalized device path/);
    await expect(client.createFileGrant(deviceId, { operation: "download_to_device", fileId: "book-1", path: "/Books", filename: "example.epub", overwrite: false })).rejects.toThrow(/mismatched file grant/);
  });

  it("preserves the contract inventory envelope without inventing its unaccepted paging fields", async () => {
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (input, init) => {
      expect(new URL(input.toString()).searchParams.get("deviceId")).toBe(deviceId);
      expect(init?.credentials).toBe("same-origin");
      return response({ schema: "nooir.plugin-inventory.v1", entries: [{ id: "reader-metadata" }] });
    }) as typeof fetch });
    await expect(client.getPluginInventory(deviceId)).resolves.toMatchObject({ schema: "nooir.plugin-inventory.v1" });
  });

  it("queues only digest-bound plugin actions and verifies the queued receipt", async () => {
    const request = { schema: "nooir.plugin-action.request.v1" as const, requestId: "b".repeat(32), pluginId: "reader-metadata", version: "1.2.0", catalogSha256: hash, action: "enable" as const };
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (_input, init) => {
      expect(init?.body).toContain('"catalogSha256"');
      return response({ schema: "nooir.plugin-action.v1", actionId: "c".repeat(32), version: "1.2.0", catalogSha256: hash, state: "queued" });
    }) as typeof fetch });
    await expect(client.queuePluginAction(request)).resolves.toMatchObject({ state: "queued", version: "1.2.0", catalogSha256: hash });
    const badReceipt = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async () => response({
      schema: "nooir.plugin-action.v1", actionId: "c".repeat(32), version: "1.2.0", catalogSha256: "d".repeat(64), state: "queued",
    })) as typeof fetch });
    await expect(badReceipt.queuePluginAction(request)).rejects.toThrow(/mismatched plugin action receipt/);
  });

  it("replaces only digest-bound declared Plugin Hub permissions and supports revocation", async () => {
    let requestBody = "";
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (_input, init) => {
      expect(init?.method).toBe("PUT");
      requestBody = String(init?.body);
      return response(JSON.parse(requestBody));
    }) as typeof fetch });
    const request = { schema: "nooir.plugin-permission.v1" as const, pluginId: "reader-metadata", version: "1.2.0", catalogSha256: hash,
      capabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] as ("ReaderMetadataRead" | "ReaderProgressEventsV1")[] };
    await expect(client.setPluginPermissions(request)).resolves.toEqual(request);
    expect(requestBody).toContain('"catalogSha256"');
    await expect(client.setPluginPermissions({ ...request, capabilities: [] })).resolves.toMatchObject({ capabilities: [] });
    await expect(client.setPluginPermissions({ ...request, capabilities: ["UnverifiedCapability"] as never })).rejects.toThrow(/invalid/);
    const mismatched = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async () => response({
      ...request, catalogSha256: "d".repeat(64),
    })) as typeof fetch });
    await expect(mismatched.setPluginPermissions(request)).rejects.toThrow(/mismatched digest-bound/);
  });
});
