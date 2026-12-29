import { randomBytes } from "node:crypto";
import { lstat, mkdir, open, readFile, rename } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { verifySignedPluginInventory, type PluginInventoryCompatibility, type PluginInventoryLedger, type PluginInventoryTrustAnchor } from "./signedPluginInventory.ts";

export type SignedPluginInventorySource = {
  payloadUrl: string;
  envelopeUrl: string;
  allowedOrigins: readonly string[];
  trustAnchor: PluginInventoryTrustAnchor;
  channel: "stable" | "rc";
  compatibility: Readonly<Record<string, PluginInventoryCompatibility>>;
  ledgerPath: string;
};

function immutableHttpsUrl(raw: string, allowedOrigins: readonly string[]): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.hash || url.search || !allowedOrigins.includes(url.origin) ||
      !url.pathname.split("/").some((segment) => /^[a-f0-9]{40}$/i.test(segment))) {
    throw new Error("Plugin Hub payload and signature URLs must be HTTPS, origin-allowlisted, query-free immutable commit URLs.");
  }
  return url;
}

async function fetchBounded(url: URL, limit: number, fetcher: typeof fetch): Promise<Uint8Array> {
  const response = await fetcher(url, { method: "GET", redirect: "error", cache: "no-store", headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Signed Plugin Hub inventory fetch failed (${response.status}).`);
  const declared = response.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) < 1 || Number(declared) > limit)) {
    await response.body?.cancel(); throw new Error("Signed Plugin Hub inventory response exceeds its size bound.");
  }
  if (!response.body) throw new Error("Signed Plugin Hub inventory response has no body.");
  const reader = response.body.getReader(); const parts: Uint8Array[] = []; let size = 0;
  try {
    for (;;) {
      const item = await reader.read();
      if (item.done) break;
      size += item.value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error("Signed Plugin Hub inventory response exceeds its size bound."); }
      parts.push(item.value);
    }
  } finally { reader.releaseLock(); }
  if (!size) throw new Error("Signed Plugin Hub inventory response is empty.");
  const result = new Uint8Array(size); let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.byteLength; }
  return result;
}

async function readLedger(path: string): Promise<PluginInventoryLedger | undefined> {
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.isSymbolicLink() || process.platform !== "win32" && (info.mode & 0o077)) {
      throw new Error("Plugin Hub anti-rollback ledger must be a private regular file.");
    }
    const raw: unknown = JSON.parse(await readFile(path, "utf8"));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Plugin Hub anti-rollback ledger is invalid.");
    const value = raw as Record<string, unknown>;
    if (Object.keys(value).sort().join(",") !== "keyId,schema,sequence,signedDigest" || value.schema !== "nooir.plugin-inventory-ledger.v1" ||
        typeof value.sequence !== "string" || !/^[1-9][0-9]{0,19}$/.test(value.sequence) || typeof value.keyId !== "string" || !/^[a-f0-9]{64}$/.test(value.keyId) ||
        typeof value.signedDigest !== "string" || !/^[a-f0-9]{64}$/.test(value.signedDigest)) throw new Error("Plugin Hub anti-rollback ledger is invalid.");
    return { sequence: value.sequence, keyId: value.keyId, signedDigest: value.signedDigest };
  } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined; throw error; }
}

async function writeLedger(path: string, ledger: PluginInventoryLedger): Promise<void> {
  const parent = dirname(path); await mkdir(parent, { recursive: true, mode: 0o700 });
  const info = await lstat(parent);
  if (!info.isDirectory() || info.isSymbolicLink() || process.platform !== "win32" && (info.mode & 0o077)) {
    throw new Error("Plugin Hub ledger directory must be owner-private (0700 or stricter).");
  }
  const temporary = resolve(parent, `.${randomBytes(16).toString("hex")}.plugin-ledger.tmp`);
  const body = `${JSON.stringify({ schema: "nooir.plugin-inventory-ledger.v1", ...ledger })}\n`;
  const file = await open(temporary, "wx", 0o600);
  try { await file.writeFile(body, "utf8"); await file.sync(); } finally { await file.close(); }
  await rename(temporary, path);
}

/** Fetches exact pinned source bytes, verifies firmware-compatible signatures, and persists anti-rollback state. */
export async function loadSignedPluginInventory(source: SignedPluginInventorySource, fetcher: typeof fetch = fetch) {
  if (!source.allowedOrigins.length || new Set(source.allowedOrigins).size !== source.allowedOrigins.length ||
      source.allowedOrigins.some((origin) => { try { const url = new URL(origin); return url.protocol !== "https:" || url.origin !== origin || url.pathname !== "/"; } catch { return true; } })) {
    throw new Error("Plugin Hub source origin allowlist must contain exact HTTPS origins.");
  }
  const payloadUrl = immutableHttpsUrl(source.payloadUrl, source.allowedOrigins);
  const envelopeUrl = immutableHttpsUrl(source.envelopeUrl, source.allowedOrigins);
  const ledgerPath = resolve(source.ledgerPath);
  if (payloadUrl.href === envelopeUrl.href || !Object.keys(source.compatibility).length) throw new Error("Plugin Hub source URLs or compatibility map are incomplete.");
  const previousLedger = await readLedger(ledgerPath);
  const [payloadBytes, envelopeBytes] = await Promise.all([fetchBounded(payloadUrl, 64 * 1024, fetcher), fetchBounded(envelopeUrl, 1024, fetcher)]);
  const verified = verifySignedPluginInventory({ payloadBytes, envelopeBytes, trustAnchor: source.trustAnchor, channel: source.channel,
    compatibility: source.compatibility, previousLedger });
  await writeLedger(ledgerPath, { sequence: verified.sequence, keyId: verified.keyId, signedDigest: verified.signedDigest });
  return verified;
}
