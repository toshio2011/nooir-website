import { createHash } from "node:crypto";
import { createServer, request } from "node:http";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { OwnerRelaySessionAuthority } from "./ownerRelaySessionAuthority";
import { createOwnerRelaySessionRoutes } from "./ownerRelaySessionRoutes";

const origin = "https://reader.example";
const secret = Buffer.alloc(32, 19).toString("base64url");
let server: Server | undefined;
afterEach(async () => { if (server?.listening) await new Promise<void>((resolve) => server!.close(() => resolve())); server = undefined; });

function send(port: number, method: string, body?: unknown, cookie?: string, requestOrigin = origin) {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: any }>((resolve, reject) => {
    const bytes = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
    const req = request({ host: "127.0.0.1", port, method, path: "/owner/session", headers: { host: "reader.example", origin: requestOrigin,
      ...(bytes ? { "content-type": "application/json", "content-length": bytes.length } : {}), ...(cookie ? { cookie } : {}) } }, (res) => {
      const parts: Buffer[] = []; res.on("data", (part) => parts.push(Buffer.from(part)));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: JSON.parse(Buffer.concat(parts).toString("utf8")) }));
    });
    req.on("error", reject); if (bytes) req.write(bytes); req.end();
  });
}

describe("owner relay same-origin session routes", () => {
  it("logs in, reads paired devices, rejects foreign Origin, and revokes the cookie", async () => {
    const authority = new OwnerRelaySessionAuthority({ username: "owner", loginSecretSha256: createHash("sha256").update(secret).digest("hex"), pairedDeviceIds: ["reader-x4"] });
    const routes = createOwnerRelaySessionRoutes(authority, origin);
    server = createServer((req, res) => { void routes(req, res, () => { res.writeHead(404).end(); }); });
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;
    expect((await send(port, "POST", { schema: "nooir.owner-login.v1", username: "owner", secret }, undefined, "https://attacker.example")).status).toBe(403);
    const login = await send(port, "POST", { schema: "nooir.owner-login.v1", username: "owner", secret });
    expect(login.status).toBe(200); expect(login.body.pairedDeviceIds).toEqual(["reader-x4"]);
    const cookie = String(login.headers["set-cookie"]).split(";")[0]!;
    expect((await send(port, "GET", undefined, cookie)).status).toBe(200);
    const logout = await send(port, "POST", { schema: "nooir.owner-logout.v1" }, cookie);
    expect(logout.status).toBe(200);
    expect((await send(port, "GET", undefined, cookie)).status).toBe(401);
  });
});
