const STATIC_CACHE = 'fluxo-static-v5';
const PAGE_CACHE = 'fluxo-pages-v5';
const ALLOWED_CACHES = new Set([STATIC_CACHE, PAGE_CACHE]);

const BYPASS_PREFIXES = [
  '/api/',
  '/admin',
  '/webhook',
  '/health',
  '/payment-result',
  '/sw.js',
];

const IMMUTABLE_PREFIXES = [
  '/_next/static/',
  '/_next/data/',
  '/fonts/',
  '/brands/',
  '/images/',
  '/selection-guides/',
  '/favicon.svg',
];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !ALLOWED_CACHES.has(key))
          .map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  if (IMMUTABLE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      }),
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGE_CACHE);
        const cached = await cache.match(request, { ignoreSearch: true });
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);

        if (cached) {
          event.waitUntil(networkPromise.catch(() => undefined));
          return cached;
        }
        return networkPromise;
      })(),
    );
  }
});
