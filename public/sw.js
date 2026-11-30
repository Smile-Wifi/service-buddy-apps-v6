const CACHE = "sb-v6";
const SHELL = ["/", "/customer.css", "/customer.js", "/ui.js", "/icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname === "/config.js") {
    return;
  }
  e.respondWith(
    (async () => {
      try {
        const res = await fetch(e.request);
        // Clone IMMEDIATELY - before res is returned / read anywhere.
        // cache.put() reads the clone, the page gets the original.
        if (res.ok && res.type === "basic") {
          const clone = res.clone();
          e.waitUntil(
            caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {})
          );
        }
        return res;
      } catch {
        const cached = await caches.match(e.request);
        // Never return undefined - it breaks the page
        if (cached) return cached;
        if (e.request.mode === "navigate") return caches.match("/");
        return new Response("Offline", { status: 503 });
      }
    })()
  );
});
