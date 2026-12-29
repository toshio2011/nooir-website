import { createServer } from "node:https";
import { createHash, createPrivateKey, createPublicKey, timingSafeEqual, X509Certificate } from "node:crypto";
import { lstat, mkdir, readFile, realpath, stat } from "node:fs/promises";
import { isIP } from "node:net";
import { dirname, extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createOwnerRelayMiddleware, type OwnerRelayOptions } from "../src/devices/devRelayFixture.ts";
import { OwnerRelaySessionAuthority, type OwnerRelayAuthConfig } from "../src/devices/ownerRelaySessionAuthority.ts";
import { createOwnerRelaySessionRoutes } from "../src/devices/ownerRelaySessionRoutes.ts";
import { loadSignedPluginInventory, type SignedPluginInventorySource } from "../src/devices/signedPluginInventoryProvider.ts";

type OwnerConfig = Omit<OwnerRelayOptions, "resolveWebsiteSession" | "pluginInventory"> & {
  listenHost: string;
  listenPort: number;
  tlsCertificatePath: string;
  tlsPrivateKeyPath: string;
  distributionDirectory: string;
  ownerSession: OwnerRelayAuthConfig;
  pluginInventorySource: Omit<SignedPluginInventorySource, "ledgerPath">;
};
const fail = (message: string): never => { throw new Error(`Owner relay: ${message}`); };
if (process.env.NOOIR_ENABLE_OWNER_RELAY !== "1") fail("set NOOIR_ENABLE_OWNER_RELAY=1 only after owner provisioning and acceptance.");
const rawConfigPath = process.env.NOOIR_OWNER_RELAY_CONFIG;
if (!rawConfigPath) fail("NOOIR_OWNER_RELAY_CONFIG must point to a private owner configuration module.");
const configPath = resolve(rawConfigPath);
const configInfo = await lstat(configPath);
if (!configInfo.isFile() || configInfo.isSymbolicLink() || (process.platform !== "win32" && (configInfo.mode & 0o077))) {
  fail("configuration must be a regular owner-readable file with private POSIX permissions (0600 or stricter).");
}
const loaded = await import(pathToFileURL(configPath).href) as { default?: OwnerConfig };
const config = loaded.default;
if (!config || !config.expectedOrigin || !config.listenHost || !Number.isInteger(config.listenPort) || config.listenPort < 1 || config.listenPort > 65535 ||
    !config.tlsCertificatePath || !config.tlsPrivateKeyPath || !config.distributionDirectory || !config.storagePath ||
    !config.ownerSession || !config.pluginInventorySource || !config.devices || !Object.keys(config.devices).length) {
  fail("configuration is missing HTTPS, Website files, durable storage, device registry values, local session values, or signed Plugin Hub source values.");
}
const origin = new URL(config.expectedOrigin);
if (origin.protocol !== "https:" || origin.origin !== config.expectedOrigin || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
  fail("expectedOrigin must be one exact HTTPS origin.");
}
function privateListenAddress(value: string): boolean {
  const version = isIP(value);
  if (version === 4) {
    const parts = value.split(".").map(Number);
    return parts[0] === 10 || parts[0] === 127 || parts[0] === 192 && parts[1] === 168 || parts[0] === 172 && parts[1]! >= 16 && parts[1]! <= 31 ||
      parts[0] === 169 && parts[1] === 254;
  }
  if (version === 6) {
    const normalized = value.toLowerCase();
    return normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb");
  }
  return false;
}
if (!privateListenAddress(config.listenHost)) fail("listenHost must be a numeric loopback or private/LAN address; wildcard and public binds are disabled.");
const certPath = resolve(config.tlsCertificatePath), keyPath = resolve(config.tlsPrivateKeyPath);
const [certInfo, keyInfo] = await Promise.all([lstat(certPath), lstat(keyPath)]);
if (!certInfo.isFile() || certInfo.isSymbolicLink() || !keyInfo.isFile() || keyInfo.isSymbolicLink() ||
    (process.platform !== "win32" && (keyInfo.mode & 0o077))) fail("TLS certificate/key must be regular files and the private key owner-only.");
const certPem = await readFile(certPath), keyPem = await readFile(keyPath);
const certificate = new X509Certificate(certPem), privateKey = createPrivateKey(keyPem);
const certSpki = certificate.publicKey.export({ type: "spki", format: "der" });
const keySpki = createPublicKey(privateKey).export({ type: "spki", format: "der" });
const certHostMatches = /^\d+(?:\.\d+){3}$/.test(origin.hostname) || origin.hostname.includes(":")
  ? certificate.checkIP(origin.hostname) : certificate.checkHost(origin.hostname);
if (!certHostMatches || certificate.validFromDate.getTime() > Date.now() || certificate.validToDate.getTime() <= Date.now() ||
    certSpki.length !== keySpki.length || !timingSafeEqual(certSpki, keySpki)) fail("TLS certificate must be current, match its private key, and cover expectedOrigin.");
const storagePath = resolve(config.storagePath);
await mkdir(dirname(storagePath), { recursive: true, mode: 0o700 });
const storageDirectoryInfo = await lstat(dirname(storagePath));
if (!storageDirectoryInfo.isDirectory() || storageDirectoryInfo.isSymbolicLink() ||
    (process.platform !== "win32" && (storageDirectoryInfo.mode & 0o077))) {
  fail("the relay-state parent directory must be a real owner-private directory (0700 or stricter on POSIX).");
}
try {
  const storeInfo = await lstat(storagePath);
  if (!storeInfo.isFile() || storeInfo.isSymbolicLink()) fail("storagePath must be a regular file, not a symlink.");
  if (process.platform !== "win32" && (storeInfo.mode & 0o077)) fail("existing relay state must already be owner-private (0600 or stricter on POSIX).");
} catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
const dist = await realpath(resolve(config.distributionDirectory));
const indexPath = resolve(dist, "index.html");
const [distInfo, indexInfo] = await Promise.all([stat(dist), lstat(indexPath)]);
if (!distInfo.isDirectory() || !indexInfo.isFile() || indexInfo.isSymbolicLink()) fail("distributionDirectory must contain a completed Website build with a regular index.html.");
const authority = new OwnerRelaySessionAuthority(config.ownerSession);
if (config.ownerSession.pairedDeviceIds.some((deviceId) => !config.devices[deviceId])) {
  fail("ownerSession.pairedDeviceIds must refer only to enrolled device registry entries.");
}
for (const [pairedId, mapping] of Object.entries(config.pluginInventorySource.compatibility)) {
  if (!config.devices[pairedId] || !mapping || typeof mapping.deviceId !== "string" || typeof mapping.firmwareId !== "string") {
    fail("Plugin Hub compatibility entries must bind enrolled Website device IDs to explicit firmware deviceId and firmwareId values.");
  }
}
let verifiedInventory: Awaited<ReturnType<typeof loadSignedPluginInventory>>;
try {
  verifiedInventory = await loadSignedPluginInventory({ ...config.pluginInventorySource, ledgerPath: `${storagePath}.plugin-inventory-ledger.json` });
} catch (error) { fail(error instanceof Error ? `signed Plugin Hub inventory unavailable: ${error.message}` : "signed Plugin Hub inventory unavailable."); }
const pluginInventory = Object.fromEntries(Object.keys(config.devices).map((deviceId) => [deviceId, verifiedInventory.entriesByCompatibility[deviceId] ?? []]));
const relay = createOwnerRelayMiddleware({ ...config, storagePath, resolveWebsiteSession: (req) => authority.resolve(req), pluginInventory });
const sessionRoutes = createOwnerRelaySessionRoutes(authority, config.expectedOrigin);
const contentTypes: Record<string, string> = { ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".ico": "image/x-icon", ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".woff2": "font/woff2" };

const server = createServer({ cert: certPem, key: keyPem, minVersion: "TLSv1.2" }, (req, res) => {
  void sessionRoutes(req, res, () => { void relay(req, res, async () => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }).end(); return; }
      const url = new URL(req.url ?? "/", config.expectedOrigin);
      let pathname: string;
      try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
      const candidate = resolve(dist, `.${pathname}`);
      if (candidate !== dist && !candidate.startsWith(`${dist}${sep}`)) { res.writeHead(403).end(); return; }
      let file = candidate;
      try {
        file = await realpath(file);
        if (file !== dist && !file.startsWith(`${dist}${sep}`)) { res.writeHead(403).end(); return; }
        if ((await stat(file)).isDirectory()) file = await realpath(resolve(file, "index.html"));
      }
      catch { file = resolve(dist, "index.html"); }
      if (!file.startsWith(`${dist}${sep}`) && file !== resolve(dist, "index.html")) { res.writeHead(403).end(); return; }
      const body = await readFile(file);
      const relative = file.slice(dist.length + 1);
      const noCache = relative === "index.html" || relative === "sw.js" || relative === "service-worker.js";
      res.writeHead(200, { "Content-Type": contentTypes[extname(file)] ?? "application/octet-stream", "Content-Length": body.length,
        "Cache-Control": noCache ? "no-cache, no-store, must-revalidate" : "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
      if (req.method === "HEAD") res.end(); else res.end(body);
    } catch { if (!res.headersSent) res.writeHead(404, { "Cache-Control": "no-store" }); res.end(); }
  }); });
});
server.listen(config.listenPort, config.listenHost, () => {
  const fingerprint = createHash("sha256").update(certSpki).digest("hex");
  console.log(`Nooir owner relay serving ${config.expectedOrigin}; device certificate key SHA-256 ${fingerprint}.`);
});
const stop = () => server.close(() => process.exit(0));
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
