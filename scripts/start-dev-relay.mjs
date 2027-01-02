import { createHash, createPublicKey, X509Certificate } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, chmod, writeFile, rm, mkdir, lstat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const temp = await mkdtemp(join(tmpdir(), "nooir-dev-relay-"));
if (process.platform !== "win32") await chmod(temp, 0o700);
const run = (args) => execFileSync("openssl", args, { stdio: "ignore" });
const cert = join(temp, "relay-cert.pem"), key = join(temp, "relay-key.pem"), ca = join(temp, "dev-root.pem");
const caKey = join(temp, "dev-root-key.pem"), simulatorKey = join(temp, "simulator-key.pem"), simulatorPublic = join(temp, "simulator-public.pem");
const csr = join(temp, "relay.csr"), ext = join(temp, "relay.ext");
const port = String(Number(process.env.NOOIR_DEV_RELAY_PORT ?? "5173"));
if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) throw new Error("NOOIR_DEV_RELAY_PORT must be 1024–65535.");
const relayStore = resolve(process.env.NOOIR_DEV_RELAY_STORE ?? join(homedir(), ".nooir", "dev-relay", "relay-state.json"));
await mkdir(dirname(relayStore), { recursive: true, mode: 0o700 });
if (process.platform !== "win32") await chmod(dirname(relayStore), 0o700);
try {
  const storeInfo = await lstat(relayStore);
  if (!storeInfo.isFile() || storeInfo.isSymbolicLink()) throw new Error("NOOIR_DEV_RELAY_STORE must name a regular file, not a symlink.");
  if (process.platform !== "win32") await chmod(relayStore, 0o600);
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

try {
  run(["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", caKey, "-out", ca, "-subj", "/CN=Nooir-Temporary-Development-Root", "-days", "1", "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign,cRLSign"]);
  run(["req", "-new", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", key, "-out", csr, "-subj", "/CN=localhost"]);
  await writeFile(ext, "[server]\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1\n", { mode: 0o600 });
  run(["x509", "-req", "-in", csr, "-CA", ca, "-CAkey", caKey, "-CAcreateserial", "-out", cert, "-days", "1", "-extfile", ext, "-extensions", "server"]);
  run(["genpkey", "-algorithm", "EC", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-out", simulatorKey]);
  run(["pkey", "-in", simulatorKey, "-pubout", "-out", simulatorPublic]);
  if (process.platform !== "win32") {
    await chmod(key, 0o600);
    await chmod(caKey, 0o600);
    await chmod(simulatorKey, 0o600);
  }
  const identity = { deviceId: "sim-x4-local", family: "folio-nooir", model: "x4-simulator", boardRevision: "development", firmwareVersion: "1.6.8-dev", buildId: "local-relay" };
  const device = join(temp, "simulator-device.json");
  await writeFile(device, JSON.stringify({ identity, capabilities: [{ name: "device.read", version: 1 }, { name: "sync.push", version: 1 }] }, null, 2), { mode: 0o600 });
  const rootFingerprint = new X509Certificate(await (await import("node:fs/promises")).readFile(ca)).fingerprint256;
  const simulatorFingerprint = createHash("sha256").update(createPublicKey(await (await import("node:fs/promises")).readFile(simulatorPublic)).export({ type: "spki", format: "der" })).digest("hex").toUpperCase().match(/.{2}/g)?.join(":");
  console.log("Starting Nooir simulator-only HTTPS relay on https://localhost:" + port);
  console.log("Temporary root certificate SHA-256: " + rootFingerprint);
  console.log("Simulator public-key SHA-256: " + simulatorFingerprint);
  console.log("The browser must explicitly trust this temporary root to verify the local HTTPS certificate. Do not use it outside development; all private keys are deleted at exit.");
  console.log("Simulator fixture key: " + simulatorKey);
  const env = {
    ...process.env,
    NOOIR_ENABLE_DEV_RELAY: "1",
    NOOIR_DEV_TLS_CERT: cert,
    NOOIR_DEV_TLS_KEY: key,
    NOOIR_DEV_DEVICE_PUBLIC_KEY: simulatorPublic,
    NOOIR_DEV_DEVICE_JSON: device,
    NOOIR_DEV_RELAY_ORIGIN: "https://localhost:" + port,
    NOOIR_DEV_RELAY_STORE: relayStore,
  };
  const vite = spawn(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", port, "--strictPort"], { cwd: root, env, stdio: "inherit" });
  const cleanup = () => { if (!vite.killed) vite.kill("SIGTERM"); };
  process.once("SIGINT", cleanup); process.once("SIGTERM", cleanup);
  const code = await new Promise((resolveCode) => vite.once("exit", resolveCode));
  process.exitCode = typeof code === "number" ? code : 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}

