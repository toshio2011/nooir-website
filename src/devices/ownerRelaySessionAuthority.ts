import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { WebsiteSessionFixture } from "./devRelayFixture.ts";

export const OWNER_SESSION_COOKIE = "__Host-nooir-owner";
export const DEFAULT_OWNER_SESSION_MS = 8 * 60 * 60 * 1000;
export type OwnerRelayAuthConfig = {
  username: string;
  loginSecretSha256: string;
  pairedDeviceIds: readonly string[];
  sessionLifetimeMs?: number;
};
type OwnerSession = WebsiteSessionFixture & { expiresAt: number };

function constantTimeTextEqual(left: string, right: string): boolean {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return left.length === right.length && timingSafeEqual(leftHash, rightHash);
}

/** Built-in single-owner local HTTPS session authority; no browser bearer is used for device APIs. */
export class OwnerRelaySessionAuthority {
  private readonly config: OwnerRelayAuthConfig;
  private readonly now: () => number;
  private readonly sessions = new Map<string, OwnerSession>();

  constructor(config: OwnerRelayAuthConfig, now: () => number = Date.now) {
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(config.username) || !/^[a-f0-9]{64}$/.test(config.loginSecretSha256) ||
        !Array.isArray(config.pairedDeviceIds) || config.pairedDeviceIds.length > 64 ||
        config.pairedDeviceIds.some((id) => !/^[A-Za-z0-9._:-]{1,32}$/.test(id)) || new Set(config.pairedDeviceIds).size !== config.pairedDeviceIds.length ||
        (config.sessionLifetimeMs !== undefined && (!Number.isSafeInteger(config.sessionLifetimeMs) || config.sessionLifetimeMs < 60_000 || config.sessionLifetimeMs > 24 * 60 * 60 * 1000))) {
      throw new Error("Owner relay local session configuration is invalid.");
    }
    this.config = config;
    this.now = now;
  }

  login(username: string, secret: string): { cookie: string; session: OwnerSession } | undefined {
    const suppliedHash = createHash("sha256").update(secret).digest("hex");
    const usernameValid = constantTimeTextEqual(username, this.config.username);
    const secretValid = /^[A-Za-z0-9_-]{43}$/.test(secret) && timingSafeEqual(Buffer.from(suppliedHash, "hex"), Buffer.from(this.config.loginSecretSha256, "hex"));
    if (!usernameValid || !secretValid) return undefined;
    this.prune();
    if (this.sessions.size >= 64) throw new Error("Owner relay has reached its active session limit; log out an unused session.");
    const token = randomBytes(32).toString("base64url");
    const session: OwnerSession = { userId: randomBytes(24).toString("hex"), pairedDeviceIds: [...this.config.pairedDeviceIds],
      expiresAt: this.now() + (this.config.sessionLifetimeMs ?? DEFAULT_OWNER_SESSION_MS) };
    this.sessions.set(token, session);
    const maxAge = Math.max(1, Math.floor((session.expiresAt - this.now()) / 1000));
    return { cookie: `${OWNER_SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`, session };
  }

  resolve(req: IncomingMessage): OwnerSession | undefined {
    const cookie = req.headers.cookie;
    if (typeof cookie !== "string" || cookie.length > 4096) return undefined;
    const entries = cookie.split(";").map((part) => part.trim()).filter((part) => part.startsWith(`${OWNER_SESSION_COOKIE}=`));
    if (entries.length !== 1) return undefined;
    const token = entries[0]!.slice(OWNER_SESSION_COOKIE.length + 1);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
    const session = this.sessions.get(token);
    if (!session || session.expiresAt <= this.now()) { this.sessions.delete(token); return undefined; }
    return session;
  }

  revoke(req: IncomingMessage): string {
    const cookie = req.headers.cookie;
    if (typeof cookie === "string") {
      const entries = cookie.split(";").map((part) => part.trim()).filter((part) => part.startsWith(`${OWNER_SESSION_COOKIE}=`));
      if (entries.length === 1) this.sessions.delete(entries[0]!.slice(OWNER_SESSION_COOKIE.length + 1));
    }
    return `${OWNER_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
  }

  private prune(): void {
    for (const [token, session] of this.sessions) if (session.expiresAt <= this.now()) this.sessions.delete(token);
  }
}
