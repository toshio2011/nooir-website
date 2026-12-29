import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { OwnerRelaySessionAuthority } from "./ownerRelaySessionAuthority";

const secret = Buffer.alloc(32, 7).toString("base64url");
const config = { username: "owner", loginSecretSha256: createHash("sha256").update(secret).digest("hex"), pairedDeviceIds: ["reader-x4"] };

describe("private owner relay Website session authority", () => {
  it("issues a Secure HttpOnly SameSite session, expires it, and revokes it", () => {
    let now = 1000;
    const authority = new OwnerRelaySessionAuthority(config, () => now);
    expect(authority.login("owner", "wrong" )).toBeUndefined();
    const login = authority.login("owner", secret)!;
    expect(login.cookie).toMatch(/^__Host-nooir-owner=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict;/);
    const request = { headers: { cookie: login.cookie.split(";")[0] } } as never;
    expect(authority.resolve(request)?.pairedDeviceIds).toEqual(["reader-x4"]);
    expect(authority.revoke(request)).toContain("Max-Age=0");
    expect(authority.resolve(request)).toBeUndefined();
    const next = authority.login("owner", secret)!;
    now += 8 * 60 * 60 * 1000 + 1;
    expect(authority.resolve({ headers: { cookie: next.cookie.split(";")[0] } } as never)).toBeUndefined();
  });

  it("rejects weak configuration and invalid paired-device IDs", () => {
    expect(() => new OwnerRelaySessionAuthority({ ...config, pairedDeviceIds: ["../reader"] })).toThrow(/configuration is invalid/);
    expect(() => new OwnerRelaySessionAuthority({ ...config, loginSecretSha256: "x" })).toThrow(/configuration is invalid/);
  });
});
