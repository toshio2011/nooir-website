/** Client for the proposed same-origin Website session routes in Folio Nooir PR #99.
 * This deliberately does not reuse or expose the device Sync bearer. The client is
 * disabled by default until the Website/Master session contract is accepted.
 */
import { canonicalJson, parseJsonNoDuplicateKeys } from "./canonicalJson";

const MAX_REQUEST_BYTES = 8 * 1024;
const MAX_FILE_GRANT_REQUEST_BYTES = 1024;
const MAX_RESPONSE_BYTES = 256 * 1024;
type FetchLike = typeof fetch;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return record(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
}

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}

function utf8Text(value: unknown, maxBytes: number): value is string {
  return typeof value === "string" && value.length > 0 && !/[\u0000-\u001f\u007f]/.test(value) &&
    new TextEncoder().encode(value).byteLength <= maxBytes;
}

function safeDestination(path: string, filename: string): void {
  const pathParts = path.split("/").slice(1);
  if (!path.startsWith("/") || path.startsWith("//") || path.split("/").some((part) => /[\u0000-\u001f\u007f<>:\"|?*]/.test(part)) ||
      pathParts.some((part) => part === "." || part === ".." || !part)) {
    throw new Error("File grant destination must be a normalized device path without traversal or empty components.");
  }
  const pathBytes = new TextEncoder().encode(path).byteLength;
  const fileNameBytes = new TextEncoder().encode(filename).byteLength;
  if (!text(path, 255) || pathBytes > 255 || !text(filename, 180) || fileNameBytes > 180 || filename === "." || filename === ".." ||
      /[\\/<>:\"|?*]/.test(filename) || !/\.(epub|txt|xtc|xtch|cbz)$/i.test(filename)) {
    throw new Error("File grant path or filename is invalid.");
  }
}

export type FileGrantRequest = {
  requestId: string;
  deviceId: string;
  operation: "download_to_device" | "upload_from_device";
  fileId: string;
  path: string;
  filename: string;
  overwrite: boolean;
};

export type FileGrant = {
  schema: "nooir.file-grant.v1";
  grantId: string;
  fileId: string;
  deviceId: string;
  operation: FileGrantRequest["operation"];
  path: string;
  filename: string;
  overwrite: boolean;
  expiresAt: number;
  bytes?: number;
  sha256?: string;
};

export type PluginInventoryEntry = Record<string, unknown> & {
  id: string;
  version: string;
  catalogSha256: string;
  declaredCapabilities?: string[];
};
export type PluginInventory = Record<string, unknown> & { schema: "nooir.plugin-inventory.v1"; entries: PluginInventoryEntry[] };

export type PluginAction = {
  schema: "nooir.plugin-action.request.v1";
  requestId: string;
  deviceId: string;
  pluginId: string;
  version: string;
  catalogSha256: string;
  action: "install" | "update" | "remove" | "enable" | "disable";
};

export type PluginCapability = "ReaderMetadataRead" | "ReaderProgressEventsV1";
export type PluginPermission = {
  schema: "nooir.plugin-permission.v1";
  deviceId: string;
  pluginId: string;
  version: string;
  catalogSha256: string;
  capabilities: PluginCapability[];
};

export type QueuedPluginAction = {
  schema: "nooir.plugin-action.v1";
  actionId: string;
  requestId: string;
  deviceId: string;
  pluginId: string;
  version: string;
  catalogSha256: string;
  action: PluginAction["action"];
  state: "queued";
  expiresAt: number;
};
export type PluginActionStatus = {
  schema: "nooir.plugin-action.v1";
  actionId: string;
  requestId: string;
  deviceId: string;
  pluginId: string;
  version: string;
  catalogSha256: string;
  action: PluginAction["action"];
  state: "queued" | "acknowledged" | "expired" | "revoked";
  expiresAt: number;
  result?: "completed" | "rejected";
  resultCode?: string;
};

export type PluginPermissionRequest = {
  schema: "nooir.plugin-permission.v1";
  deviceId: string;
  pluginId: string;
  version: string;
  catalogSha256: string;
  capabilities: PluginCapability[];
};

function parseGrant(value: unknown, request: FileGrantRequest, deviceId: string): FileGrant {
  if (!record(value) || value.schema !== "nooir.file-grant.v1") throw new Error("Relay returned an unsupported file-grant schema.");
  const required = ["schema", "grantId", "fileId", "deviceId", "operation", "path", "filename", "overwrite", "expiresAt"];
  const optional = ["bytes", "sha256"];
  if (Object.keys(value).some((key) => !required.includes(key) && !optional.includes(key)) || required.some((key) => !(key in value)) ||
      !/^[a-f0-9]{32}$/.test(String(value.grantId)) || value.fileId !== request.fileId || value.deviceId !== deviceId || value.operation !== request.operation ||
      value.path !== request.path || value.filename !== request.filename || value.overwrite !== request.overwrite ||
      !Number.isSafeInteger(value.expiresAt) || Number(value.expiresAt) <= Date.now() ||
      !Number.isSafeInteger(value.bytes) || Number(value.bytes) < 0 || typeof value.sha256 !== "string" ||
      (request.operation === "download_to_device" && (Number(value.bytes) < 1 || !/^[a-f0-9]{64}$/.test(value.sha256))) ||
      (request.operation === "upload_from_device" && (Number(value.bytes) !== 0 || value.sha256 !== ""))) {
    throw new Error("Relay returned a malformed or mismatched file grant.");
  }
  return value as FileGrant;
}

function parseInventory(value: unknown, deviceId: string): PluginInventory {
  if (!record(value) || value.schema !== "nooir.plugin-inventory.v1" || !Array.isArray(value.entries) || value.entries.length > 8) {
    throw new Error(`Relay returned an invalid plugin inventory for ${deviceId}.`);
  }
  const entries = value.entries.map((entry): PluginInventoryEntry => {
    if (!record(entry) || !/^[A-Za-z0-9_-]{1,24}$/.test(String(entry.id)) || !utf8Text(entry.version, 20) ||
        !/^[a-f0-9]{64}$/.test(String(entry.catalogSha256))) throw new Error("Relay returned an invalid signed plugin inventory entry.");
    if ("declaredCapabilities" in entry && (!Array.isArray(entry.declaredCapabilities) || entry.declaredCapabilities.length > 16 ||
        entry.declaredCapabilities.some((capability) => !text(capability, 64)) || new Set(entry.declaredCapabilities).size !== entry.declaredCapabilities.length)) {
      throw new Error("Relay returned malformed declared plugin capabilities.");
    }
    return entry as PluginInventoryEntry;
  });
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) throw new Error("Relay returned duplicate Plugin Hub inventory IDs.");
  return { ...value, entries } as PluginInventory;
}

function requireInventoryBinding(entry: PluginInventoryEntry, deviceId: string, pluginId: string, version: string, catalogSha256: string): void {
  if (!/^[A-Za-z0-9._:-]{1,32}$/.test(deviceId) || entry.id !== pluginId || entry.version !== version || entry.catalogSha256 !== catalogSha256) {
    throw new Error("Plugin request does not match the selected device's current signed inventory digest.");
  }
}

function parseAction(value: unknown, request: PluginAction): QueuedPluginAction {
  if (!exact(value, ["schema", "actionId", "requestId", "deviceId", "pluginId", "version", "catalogSha256", "action", "state", "expiresAt"]) ||
      value.schema !== "nooir.plugin-action.v1" || !/^[a-f0-9]{32}$/.test(String(value.actionId)) || value.requestId !== request.requestId ||
      value.deviceId !== request.deviceId || value.pluginId !== request.pluginId || value.version !== request.version ||
      value.catalogSha256 !== request.catalogSha256 || value.action !== request.action || value.state !== "queued" ||
      !Number.isSafeInteger(value.expiresAt) || Number(value.expiresAt) <= Date.now()) {
    throw new Error("Relay returned a mismatched plugin action receipt.");
  }
  return value as QueuedPluginAction;
}

/** Same-origin Website session client. The production route gate must be explicitly opened by its owner. */
export class WebsiteRelayContractClient {
  private readonly origin: string;
  constructor(options: { baseUrl: string; enabled?: boolean; fetcher?: FetchLike; apiPrefix?: "/api/v1" | "/api/dev/v1" }) {
    const url = new URL(options.baseUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
      throw new Error("Website relay routes require a clean HTTPS origin.");
    }
    if (options.enabled !== true) throw new Error("Website relay contract routes are disabled pending owner acceptance.");
    this.origin = url.origin;
    this.apiPrefix = options.apiPrefix ?? "/api/v1";
    this.fetcher = options.fetcher ?? fetch;
  }

  private readonly fetcher: FetchLike;
  private readonly apiPrefix: "/api/v1" | "/api/dev/v1";

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    const url = new URL(path, this.origin);
    if (url.origin !== this.origin) throw new Error("Website relay request escaped its configured origin.");
    const response = await this.fetcher(url, { ...init, credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers } });
    if (!response.ok) throw new Error(`Website relay request failed (${response.status}).`);
    const declared = response.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_RESPONSE_BYTES)) throw new Error("Website relay response exceeds the client safety limit.");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Website relay response has no JSON body.");
    const parts: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_RESPONSE_BYTES) { await reader.cancel(); throw new Error("Website relay response exceeds the client safety limit."); }
        parts.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
    return parseJsonNoDuplicateKeys(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  }

  async createFileGrant(deviceId: string, request: FileGrantRequest): Promise<FileGrant> {
    if (!/^[A-Za-z0-9._:-]{1,32}$/.test(deviceId) || request.deviceId !== deviceId || !/^[a-f0-9]{32}$/.test(request.requestId) ||
        !["download_to_device", "upload_from_device"].includes(request.operation) || !/^[A-Za-z0-9_-]{1,64}$/.test(request.fileId) ||
        typeof request.overwrite !== "boolean") throw new Error("File grant identity or consent is invalid.");
    safeDestination(request.path, request.filename);
    const body = canonicalJson({ schema: "nooir.file-grant.request.v1", requestId: request.requestId, deviceId: request.deviceId,
      operation: request.operation, fileId: request.fileId, path: request.path, filename: request.filename, overwrite: request.overwrite });
    if (new TextEncoder().encode(body).byteLength > MAX_FILE_GRANT_REQUEST_BYTES) throw new Error("File grant request exceeds the 1024-byte contract limit.");
    return parseGrant(await this.request(`${this.apiPrefix}/file-grants`, { method: "POST", body }), request, deviceId);
  }

  async revokeWebsiteSession(): Promise<void> {
    await this.sendNoReceipt(`${this.apiPrefix}/website/session/revoke`, { method: "POST", body: canonicalJson({ schema: "nooir.website-session-revoke.v1" }) });
  }

  async getPluginInventory(deviceId: string): Promise<PluginInventory> {
    if (!text(deviceId, 128)) throw new Error("Plugin inventory device ID is invalid.");
    const query = new URLSearchParams({ deviceId });
    return parseInventory(await this.request(`${this.apiPrefix}/plugins?${query}`), deviceId);
  }

  async queuePluginAction(request: PluginAction, inventoryEntry: PluginInventoryEntry): Promise<QueuedPluginAction> {
    if (request.schema !== "nooir.plugin-action.request.v1" || !/^[a-f0-9]{32}$/.test(request.requestId) ||
        !/^[A-Za-z0-9._:-]{1,32}$/.test(request.deviceId) || !/^[A-Za-z0-9_-]{1,24}$/.test(request.pluginId) ||
        !utf8Text(request.version, 20) || !/^[a-f0-9]{64}$/.test(request.catalogSha256) ||
        !["install", "update", "remove", "enable", "disable"].includes(request.action)) {
      throw new Error("Plugin action request is invalid.");
    }
    requireInventoryBinding(inventoryEntry, request.deviceId, request.pluginId, request.version, request.catalogSha256);
    const body = canonicalJson(request);
    if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) throw new Error("Plugin action request exceeds the Sync v1 JSON bound.");
    return parseAction(await this.request(`${this.apiPrefix}/plugins/actions`, { method: "POST", body }), request);
  }

  async setPluginPermissions(request: PluginPermissionRequest, inventoryEntry: PluginInventoryEntry): Promise<PluginPermissionRequest> {
    const allowed = new Set<PluginCapability>(["ReaderMetadataRead", "ReaderProgressEventsV1"]);
    if (request.schema !== "nooir.plugin-permission.v1" || !/^[A-Za-z0-9._:-]{1,32}$/.test(request.deviceId) ||
        !/^[A-Za-z0-9_-]{1,24}$/.test(request.pluginId) || !utf8Text(request.version, 20) ||
        !/^[a-f0-9]{64}$/.test(request.catalogSha256) || !Array.isArray(request.capabilities) ||
        request.capabilities.length > allowed.size || request.capabilities.some((capability) => !allowed.has(capability)) ||
        new Set(request.capabilities).size !== request.capabilities.length) {
      throw new Error("Plugin permission request is invalid.");
    }
    requireInventoryBinding(inventoryEntry, request.deviceId, request.pluginId, request.version, request.catalogSha256);
    if (!inventoryEntry.declaredCapabilities || request.capabilities.some((capability) => !inventoryEntry.declaredCapabilities!.includes(capability))) {
      throw new Error("Plugin permissions exceed the current signed inventory's declared capabilities.");
    }
    const body = canonicalJson(request);
    if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) throw new Error("Plugin permission request exceeds the Sync v1 JSON bound.");
    await this.sendNoReceipt(`${this.apiPrefix}/plugins/permissions`, { method: "PUT", body });
    return request;
  }

  async getPluginPermissions(deviceId: string, entry: PluginInventoryEntry): Promise<PluginPermission> {
    if (!/^[A-Za-z0-9._:-]{1,32}$/.test(deviceId) || !/^[A-Za-z0-9_-]{1,24}$/.test(entry.id) || !utf8Text(entry.version, 20) ||
        !/^[a-f0-9]{64}$/.test(entry.catalogSha256)) throw new Error("Plugin permission identity is invalid.");
    const query = new URLSearchParams({ deviceId, pluginId: entry.id, version: entry.version, catalogSha256: entry.catalogSha256 });
    const value = await this.request(`${this.apiPrefix}/plugins/permissions?${query}`);
    if (!exact(value, ["schema", "deviceId", "pluginId", "version", "catalogSha256", "capabilities"]) ||
        value.schema !== "nooir.plugin-permission.v1" || value.deviceId !== deviceId || value.pluginId !== entry.id ||
        value.version !== entry.version || value.catalogSha256 !== entry.catalogSha256 || !Array.isArray(value.capabilities) ||
        value.capabilities.length > 2 || value.capabilities.some((capability) => !["ReaderMetadataRead", "ReaderProgressEventsV1"].includes(String(capability))) ||
        new Set(value.capabilities).size !== value.capabilities.length || !entry.declaredCapabilities ||
        value.capabilities.some((capability) => !entry.declaredCapabilities!.includes(String(capability)))) {
      throw new Error("Relay returned a malformed, undeclared or mismatched Plugin Hub permission grant.");
    }
    return value as PluginPermission;
  }

  async getPluginActionStatus(deviceId: string, actionId: string): Promise<PluginActionStatus> {
    if (!/^[A-Za-z0-9._:-]{1,32}$/.test(deviceId) || !/^[a-f0-9]{32}$/.test(actionId)) {
      throw new Error("Plugin action status identity is invalid.");
    }
    const value = await this.request(`${this.apiPrefix}/plugins/actions/${actionId}`);
    if (!record(value) || value.schema !== "nooir.plugin-action.v1" || value.actionId !== actionId || !/^[a-f0-9]{32}$/.test(String(value.requestId)) || value.deviceId !== deviceId ||
        !/^[A-Za-z0-9_-]{1,24}$/.test(String(value.pluginId)) || !utf8Text(value.version, 20) || !/^[a-f0-9]{64}$/.test(String(value.catalogSha256)) ||
        !["install", "update", "remove", "enable", "disable"].includes(String(value.action)) ||
        !["queued", "acknowledged", "expired", "revoked"].includes(String(value.state)) || !Number.isSafeInteger(value.expiresAt) ||
        (value.result !== undefined && !["completed", "rejected"].includes(String(value.result))) ||
        (value.resultCode !== undefined && (typeof value.resultCode !== "string" || !/^[a-z0-9-]{1,32}$/.test(value.resultCode)))) {
      throw new Error("Relay returned a malformed or mismatched Plugin Hub status.");
    }
    return value as PluginActionStatus;
  }

  private async sendNoReceipt(path: string, init: RequestInit): Promise<void> {
    const url = new URL(path, this.origin);
    const response = await this.fetcher(url, { ...init, credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: { Accept: "application/json", "Content-Type": "application/json", ...init.headers } });
    if (!response.ok) throw new Error(`Website relay request failed (${response.status}).`);
    const declared = response.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_RESPONSE_BYTES)) {
      await response.body?.cancel();
      throw new Error("Website relay response exceeds the client safety limit.");
    }
  }
}
