/* Nooir app shell only. Book inputs, archives, exports, releases, and firmware are never cached. */
const CACHE_PREFIX = "nooir-shell-";
// Bump this on a release so activation clears stale shell assets from the prior build.
const CACHE_NAME = `${CACHE_PREFIX}v4`;
// Replaced after Vite writes the hashed bundle manifest during the production build.
const PRECACHE_ASSETS = [];

function inScope(url) {
  return url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname);
}

function shellFiles() {
  const scope = self.registration.scope;
  const shell = ["index.html", "manifest.webmanifest", "icons/nooir.svg", "icons/nooir-192.png", "icons/nooir-512.png", "icons/apple-touch-icon.png"]
    .map((path) => new URL(path, scope).href);
  return [...shell, ...PRECACHE_ASSETS.map((path) => new URL(path, scope).href)];
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(shellFiles());
    // First install can activate immediately. An update waits until the app
    // offers the user an explicit, safe reload point.
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "NOOIR_ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (!inScope(url)) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(new URL("index.html", self.registration.scope), response.clone());
        return response;
      } catch {
        return (await cache.match(new URL("index.html", self.registration.scope))) || Response.error();
      }
    })());
    return;
  }

  const path = url.pathname;
  const assetsPath = new URL("assets/", self.registration.scope).pathname;
  const isShellAsset = path.startsWith(assetsPath) ||
    /\/(manifest\.webmanifest|icons\/(?:nooir(?:-192|-512)?\.png|nooir\.svg|apple-touch-icon\.png))$/.test(path);
  if (!isShellAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreVary: true });
    const update = fetch(request).then(async (response) => {
      if (response.ok && response.type === "basic") await cache.put(request, response.clone());
      return response;
    });
    if (cached) {
      event.waitUntil(update.catch(() => undefined));
      return cached;
    }
    try { return await update; } catch { return Response.error(); }
  })());
});
