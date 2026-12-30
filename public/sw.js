// Only cache the static recovery page. Never replay requests or retain app data.
const version = "voyara-offline-v1";
const recovery = "/offline.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.add(
          new Request(recovery, { cache: "reload", credentials: "omit" }),
        ),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("voyara-offline-") && key !== version)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  const url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    ![
      "/",
      "/discover",
      "/login",
      "/dashboard",
      "/admin/login",
      "/admin/dashboard",
    ].includes(url.pathname)
  )
    return;
  event.respondWith(
    fetch(req).catch(async () => {
      const cache = await caches.open(version);
      return (await cache.match(recovery)) ?? Response.error();
    }),
  );
});
