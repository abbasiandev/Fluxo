// Only fingerprinted Next assets and public, query-free HTML are reusable.
const STATIC = 'fluxo-static-v10';
const PAGES = 'fluxo-pages-v10';
const PUBLIC = /^\/(?:products(?:\/[\w-]+)?|blog(?:\/[\w-]+)?|about|contact|terms|policy)?\/?$/;

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));

self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (/^fluxo-(pages|static)-v/.test(key) && key !== STATIC && key !== PAGES) {
          await caches.delete(key);
        }
      }
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.search ||
    request.headers.has('Authorization')
  ) {
    return;
  }

  const isStaticAsset = url.pathname.startsWith('/_next/static/');
  const isPublicPage = request.mode === 'navigate' && PUBLIC.test(url.pathname);
  if (!isStaticAsset && !isPublicPage) return;

  if (isStaticAsset) {
    event.respondWith(
      (async () => {
        const hit = await caches.match(request, { cacheName: STATIC }).catch(() => undefined);
        if (hit) return hit;

        const response = await fetch(request);
        const type = response.headers.get('Content-Type') || '';
        // If a chunk is missing or mistakenly served as HTML, purge cached pages immediately.
        if (response.status === 404 || type.includes('text/html')) {
          await caches.delete(PAGES).catch(() => undefined);
          return response;
        }
        if (response.status === 200 && !response.redirected && response.type === 'basic') {
          const copy = response.clone();
          event.waitUntil(
            caches
              .open(STATIC)
              .then((cache) => cache.put(request, copy))
              .catch(() => undefined),
          );
        }
        return response;
      })(),
    );
    return;
  }

  // Public HTML: Network-First with a 2500ms timeout fallback to cached page.
  event.respondWith(
    (async () => {
      const cacheHitPromise = caches.match(request, { cacheName: PAGES }).catch(() => undefined);
      const networkPromise = fetch(request)
        .then((response) => {
          const policy = response.headers.get('Cache-Control') || '';
          const type = response.headers.get('Content-Type') || '';
          if (
            response.status === 200 &&
            !response.redirected &&
            response.type === 'basic' &&
            /public/i.test(policy) &&
            !/private|no-store|no-cache/i.test(policy) &&
            type.includes('text/html')
          ) {
            const copy = response.clone();
            event.waitUntil(
              caches
                .open(PAGES)
                .then((cache) => cache.put(request, copy))
                .catch(() => undefined),
            );
          }
          return response;
        });

      const cached = await cacheHitPromise;
      if (!cached) {
        return networkPromise;
      }

      let timerId;
      const timeoutFallback = new Promise((resolve) => {
        timerId = setTimeout(() => resolve(cached), 750);
      });

      try {
        const winner = await Promise.race([
          networkPromise.then((res) => {
            clearTimeout(timerId);
            return res;
          }),
          timeoutFallback,
        ]);
        // Ensure background network update keeps running even if timeout won.
        if (winner === cached) {
          event.waitUntil(networkPromise.catch(() => undefined));
        }
        return winner;
      } catch {
        clearTimeout(timerId);
        return cached;
      }
    })(),
  );
});
