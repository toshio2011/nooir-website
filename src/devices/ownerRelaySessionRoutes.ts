import type { IncomingMessage, ServerResponse } from "node:http";
import { OwnerRelaySessionAuthority } from "./ownerRelaySessionAuthority.ts";

const json = (res: ServerResponse, status: number, value: unknown) => {
  const body = JSON.stringify(value);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(body),
    "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(body);
};

async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const part of req) {
    const bytes = Buffer.isBuffer(part) ? part : Buffer.from(part);
    size += bytes.length;
    if (size > 2048) throw new Error("owner-session-request-too-large");
    chunks.push(bytes);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new Error("owner-session-request-invalid"); }
}

function sameOrigin(req: IncomingMessage, expectedOrigin: string): boolean {
  return req.headers.host === new URL(expectedOrigin).host && req.headers.origin === expectedOrigin;
}

/** Same-origin, Secure-cookie login/session/logout routes for the optional private HTTPS owner relay. */
export function createOwnerRelaySessionRoutes(authority: OwnerRelaySessionAuthority, expectedOrigin: string) {
  if (new URL(expectedOrigin).protocol !== "https:") throw new Error("Owner session routes require HTTPS.");
  return async (req: IncomingMessage, res: ServerResponse, next?: () => void) => {
    const path = new URL(req.url ?? "/", expectedOrigin).pathname;
    if (path !== "/owner/session") { next?.(); return; }
    if (req.headers.host !== new URL(expectedOrigin).host || req.method !== "GET" && !sameOrigin(req, expectedOrigin)) {
      json(res, 403, { error: "origin-denied" }); return;
    }
    res.setHeader("vary", "Origin");
    if (req.method === "GET") {
      const session = authority.resolve(req);
      if (!session) { json(res, 401, { error: "owner-session-required" }); return; }
      json(res, 200, { schema: "nooir.owner-session.v1", pairedDeviceIds: session.pairedDeviceIds, expiresAt: session.expiresAt }); return;
    }
    if (req.method !== "POST") { res.writeHead(405, { allow: "GET, POST", "cache-control": "no-store" }).end(); return; }
    try {
      const raw = await body(req);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("owner-session-request-invalid");
      const value = raw as Record<string, unknown>;
      if (value.schema === "nooir.owner-login.v1" && Object.keys(value).sort().join(",") === "schema,secret,username" &&
          typeof value.username === "string" && typeof value.secret === "string") {
        const result = authority.login(value.username, value.secret);
        if (!result) { json(res, 401, { error: "owner-login-denied" }); return; }
        res.setHeader("set-cookie", result.cookie);
        json(res, 200, { schema: "nooir.owner-session.v1", pairedDeviceIds: result.session.pairedDeviceIds, expiresAt: result.session.expiresAt }); return;
      }
      if (value.schema === "nooir.owner-logout.v1" && Object.keys(value).sort().join(",") === "schema") {
        const current = authority.resolve(req);
        const cookie = authority.revoke(req);
        res.setHeader("set-cookie", cookie);
        json(res, 200, { schema: "nooir.owner-logout.v1", revoked: Boolean(current) }); return;
      }
      json(res, 400, { error: "owner-session-request-invalid" });
    } catch (error) {
      json(res, 400, { error: error instanceof Error ? error.message : "owner-session-request-invalid" });
    }
  };
}
