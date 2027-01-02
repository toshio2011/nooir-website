import { describe, expect, it } from "vitest";
import { WebsiteRelayContractClient } from "./websiteRelayContractClient";

const origin = "https://nooir.example";
const deviceId = "fixture-x4";
const hash = "a".repeat(64);
const grantId = "c".repeat(32);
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
      return response({ schema: "nooir.file-grant.v1", grantId, fileId: "book-1", deviceId,
        operation: "download_to_device", path: "/Books", filename: "example.epub", overwrite: false,
        expiresAt: Date.now() + 60_000, bytes: 12, sha256: hash });
    }) as typeof fetch });
    const grant = await client.createFileGrant(deviceId, { requestId: "b".repeat(32), deviceId, operation: "download_to_device", fileId: "book-1", path: "/Books", filename: "example.epub", overwrite: false });
    expect(grant.grantId).toBe(grantId);
    expect(observed?.url).toBe(`${origin}/api/v1/file-grants`);
    expect(observed?.init?.credentials).toBe("same-origin");
    expect(new Headers(observed?.init?.headers).has("Authorization")).toBe(false);
    expect(JSON.parse(String(observed?.init?.body))).toEqual({ schema: "nooir.file-grant.request.v1", requestId: "b".repeat(32), deviceId,
      operation: "download_to_device", fileId: "book-1", path: "/Books", filename: "example.epub", overwrite: false });
  });

  it("rejects unsafe grant paths and mismatched file receipts", async () => {
    const makeClient = (fetcher: typeof fetch) => new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher });
    const fetcher = (async () => response({ schema: "nooir.file-grant.v1", grantId, fileId: "another-file", deviceId,
      operation: "download_to_device", path: "/Books", filename: "example.epub", overwrite: false, expiresAt: Date.now() + 60_000,
      bytes: 10, sha256: hash })) as typeof fetch;
    const client = makeClient(fetcher);
    const request = { requestId: "b".repeat(32), deviceId, operation: "download_to_device" as const, fileId: "book-1", path: "/Books", filename: "example.epub", overwrite: false };
    await expect(client.createFileGrant(deviceId, { ...request, path: "/Books/../private", filename: "a.epub" })).rejects.toThrow(/normalized device path/);
    await expect(client.createFileGrant(deviceId, { ...request, filename: "bad:name.epub" })).rejects.toThrow(/path or filename is invalid/);
    await expect(client.createFileGrant(deviceId, request)).rejects.toThrow(/mismatched file grant/);
  });

  it("preserves the contract inventory envelope without inventing its unaccepted paging fields", async () => {
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (input, init) => {
      expect(new URL(input.toString()).searchParams.get("deviceId")).toBe(deviceId);
      expect(init?.credentials).toBe("same-origin");
      return response({ schema: "nooir.plugin-inventory.v1", entries: [{ id: "reader-metadata", version: "1.2.0", catalogSha256: hash,
        declaredCapabilities: ["ReaderMetadataRead"] }] });
    }) as typeof fetch });
    await expect(client.getPluginInventory(deviceId)).resolves.toMatchObject({ schema: "nooir.plugin-inventory.v1", entries: [{ catalogSha256: hash }] });
  });

  it("rejects duplicate plugin identities in a device inventory", async () => {
    const entry = { id: "reader-metadata", version: "1.2.0", catalogSha256: hash, declaredCapabilities: ["ReaderMetadataRead"] };
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async () => response({
      schema: "nooir.plugin-inventory.v1", entries: [entry, entry],
    })) as typeof fetch });
    await expect(client.getPluginInventory(deviceId)).rejects.toThrow(/duplicate Plugin Hub inventory IDs/);
  });

  it("queues only digest-bound plugin actions and verifies the queued receipt", async () => {
    const request = { schema: "nooir.plugin-action.request.v1" as const, requestId: "b".repeat(32), deviceId, pluginId: "reader-metadata", version: "1.2.0", catalogSha256: hash, action: "enable" as const };
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (_input, init) => {
      expect(init?.body).toContain('"catalogSha256"');
      expect(init?.body).toContain('"deviceId"');
      return response({ schema: "nooir.plugin-action.v1", actionId: "c".repeat(32), requestId: request.requestId, deviceId,
        pluginId: request.pluginId, version: request.version, catalogSha256: hash, action: request.action, state: "queued", expiresAt: Date.now() + 60_000 });
    }) as typeof fetch });
    const inventoryEntry = { id: "reader-metadata", version: "1.2.0", catalogSha256: hash, declaredCapabilities: ["ReaderMetadataRead"] };
    await expect(client.queuePluginAction(request, inventoryEntry)).resolves.toMatchObject({ state: "queued", version: "1.2.0", catalogSha256: hash });
    const badReceipt = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async () => response({
      schema: "nooir.plugin-action.v1", actionId: "c".repeat(32), requestId: request.requestId, deviceId,
      pluginId: request.pluginId, version: "1.2.0", catalogSha256: "d".repeat(64), action: request.action,
      state: "queued", expiresAt: Date.now() + 60_000,
    })) as typeof fetch });
    await expect(badReceipt.queuePluginAction(request, inventoryEntry)).rejects.toThrow(/mismatched plugin action receipt/);
  });

  it("replaces only digest-bound declared Plugin Hub permissions and supports revocation", async () => {
    let requestBody = "";
    const client = new WebsiteRelayContractClient({ baseUrl: origin, enabled: true, fetcher: (async (input, init) => {
      expect(init?.method).toBe("PUT");
      requestBody = String(init?.body);
      expect(new URL(input.toString()).pathname).toBe("/api/v1/plugins/permissions");
      expect(init?.credentials).toBe("same-origin");
      return new Response(null, { status: 204 });
    }) as typeof fetch });
    const request = { schema: "nooir.plugin-permission.v1" as const, deviceId, pluginId: "reader-metadata", version: "1.2.0", catalogSha256: hash,
      capabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] as ("ReaderMetadataRead" | "ReaderProgressEventsV1")[] };
    const inventoryEntry = { id: "reader-metadata", version: "1.2.0", catalogSha256: hash,
      declaredCapabilities: ["ReaderMetadataRead", "ReaderProgressEventsV1"] };
    await expect(client.setPluginPermissions(request, inventoryEntry)).resolves.toEqual(request);
    expect(requestBody).toContain('"catalogSha256"');
    await expect(client.setPluginPermissions({ ...request, capabilities: [] }, inventoryEntry)).resolves.toMatchObject({ capabilities: [] });
    await expect(client.setPluginPermissions({ ...request, capabilities: ["UnverifiedCapability"] as never }, inventoryEntry)).rejects.toThrow(/invalid/);
    await expect(client.setPluginPermissions(request, { ...inventoryEntry, declaredCapabilities: ["ReaderMetadataRead"] })).rejects.toThrow(/exceed the current signed inventory/);
  });
});
