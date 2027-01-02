import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

test("same-origin service worker update installs a waiting version without displacing the active page", async ({ page }) => {
  test.setTimeout(90_000);
  let version = "v1";
  const server = createServer((request, response) => {
    if (request.url === "/sw.js") {
      response.writeHead(200, { "Content-Type": "text/javascript", "Cache-Control": "no-cache, no-store" });
      response.end(`
        const VERSION = ${JSON.stringify(version)};
        self.addEventListener("install", (event) => { if (VERSION === "v1") event.waitUntil(self.skipWaiting()); });
        self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
        self.addEventListener("message", (event) => {
          if (event.data?.type === "NOOIR_ACTIVATE_UPDATE") event.waitUntil((async () => {
            await self.skipWaiting();
            event.ports?.[0]?.postMessage("activation-requested");
          })());
          if (event.data === "VERSION" && event.ports[0]) event.ports[0].postMessage(VERSION);
        });
      `);
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "no-store" });
    response.end("<!doctype html><title>Local worker lifecycle fixture</title><main>synthetic app shell</main>");
  });

  server.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const port = (server.address() as AddressInfo).port;

  try {
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true }));
      }
    });

    const readVersion = (worker: "active" | "waiting" | "controller") => page.evaluate(async (which) => {
      const registration = await navigator.serviceWorker.getRegistration();
      const target = which === "controller" ? navigator.serviceWorker.controller : registration?.[which];
      const workerStates = () => JSON.stringify({
        controller: navigator.serviceWorker.controller?.state ?? null,
        active: registration?.active?.state ?? null,
        waiting: registration?.waiting?.state ?? null,
        installing: registration?.installing?.state ?? null,
      });
      if (!target) return `missing ${which} worker; ${workerStates()}`;
      const channel = new MessageChannel();
      try {
        return await new Promise<string>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error(`Service worker ${which} version probe timed out; ${workerStates()}`)), 10_000);
          channel.port1.onmessage = (event) => { window.clearTimeout(timeout); resolve(String(event.data)); };
          target.postMessage("VERSION", [channel.port2]);
        });
      } finally { channel.port1.close(); }
    }, worker);
    const expectVersion = (worker: "active" | "waiting" | "controller", version: string) =>
      expect.poll(() => readVersion(worker), { timeout: 15_000, intervals: [100, 250, 500] }).toBe(version);

    await expectVersion("active", "v1");
    await expectVersion("controller", "v1");
    version = "v2";
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expectVersion("waiting", "v2");
    expect(await readVersion("active")).toBe("v1");
    expect(await readVersion("controller")).toBe("v1");
    await page.evaluate(() => {
      sessionStorage.removeItem("nooir-activation-reloaded");
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        sessionStorage.setItem("nooir-activation-reloaded", "yes");
      }, { once: true });
    });
    const activationAck = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.waiting) throw new Error("Expected the v2 worker to remain waiting before user activation");
      const channel = new MessageChannel();
      const ack = new Promise<string>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Waiting worker did not acknowledge the activation request")), 15_000);
        channel.port1.onmessage = (event) => { window.clearTimeout(timeout); resolve(String(event.data)); };
      });
      registration.waiting.postMessage({ type: "NOOIR_ACTIVATE_UPDATE" }, [channel.port2]);
      try { return await ack; } finally { channel.port1.close(); }
    });
    expect(activationAck).toBe("activation-requested");
    await expectVersion("active", "v2");
    await expectVersion("controller", "v2");
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("nooir-activation-reloaded")), { timeout: 15_000 }).toBe("yes");
    await page.reload();
    await expectVersion("controller", "v2");
  } finally {
    await page.goto("about:blank");
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
