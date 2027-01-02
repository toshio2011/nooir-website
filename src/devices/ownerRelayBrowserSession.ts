export type OwnerRelayBrowserSession = { pairedDeviceIds: string[]; expiresAt: number };
type FetchLike = typeof fetch;

function parseSession(value: unknown): OwnerRelayBrowserSession {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Owner session response is invalid.");
  const session = value as Record<string, unknown>;
  if (session.schema !== "nooir.owner-session.v1" || !Array.isArray(session.pairedDeviceIds) || session.pairedDeviceIds.length > 64 ||
      session.pairedDeviceIds.some((id) => typeof id !== "string" || !/^[A-Za-z0-9._:-]{1,32}$/.test(id)) ||
      new Set(session.pairedDeviceIds).size !== session.pairedDeviceIds.length || !Number.isSafeInteger(session.expiresAt) || Number(session.expiresAt) <= Date.now()) {
    throw new Error("Owner session response is invalid.");
  }
  return { pairedDeviceIds: session.pairedDeviceIds as string[], expiresAt: Number(session.expiresAt) };
}

/** Browser-only same-origin session client. It never persists owner login material in browser storage. */
export class OwnerRelayBrowserSessionClient {
  private readonly origin: string;
  private readonly fetcher: FetchLike;
  constructor(origin: string, fetcher: FetchLike = fetch) {
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.origin !== origin || url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
      throw new Error("Owner relay login requires the exact HTTPS origin.");
    }
    this.origin = origin; this.fetcher = fetcher;
  }

  private async request(method: "GET" | "POST", body?: unknown): Promise<unknown> {
    const response = await this.fetcher(new URL("/owner/session", this.origin), { method, credentials: "same-origin", cache: "no-store", redirect: "error",
      headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!response.ok) throw new Error(response.status === 401 ? "Owner login is required or was rejected." : `Owner session request failed (${response.status}).`);
    return response.json();
  }

  async current(): Promise<OwnerRelayBrowserSession> { return parseSession(await this.request("GET")); }
  async login(username: string, secret: string): Promise<OwnerRelayBrowserSession> {
    const value = await this.request("POST", { schema: "nooir.owner-login.v1", username, secret });
    return parseSession(value);
  }
  async logout(): Promise<void> { await this.request("POST", { schema: "nooir.owner-logout.v1" }); }
}
