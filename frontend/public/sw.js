// Only fingerprinted Next assets and public, query-free HTML are reusable.
const STATIC = 'fluxo-static-v6';
const PAGES = 'fluxo-pages-v6';
const PUBLIC = /^\/(?:products(?:\/[\w-]+)?|blog(?:\/[\w-]+)?|about|contact|terms|policy)?\/?$/;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (/^fluxo-(pages|static)-v/.test(key) && key !== STATIC && key !== PAGES) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search || request.headers.has('Authorization')) return;
  const asset = url.pathname.startsWith('/_next/static/');
  if (!asset && !(request.mode === 'navigate' && PUBLIC.test(url.pathname))) return;

  const cached = caches.match(request, {cacheName: asset ? STATIC : PAGES}).catch(() => undefined);
  const fresh = cached.then(async hit => {
    if (asset && hit) return { response: hit };
    const response = await fetch(request);
    const policy = response.headers.get('Cache-Control') || '';
    const type = response.headers.get('Content-Type') || '';
    if (response.status === 200 && !response.redirected && response.type === 'basic'
        && /public/i.test(policy) && !/private|no-store|no-cache/i.test(policy)
        && (asset ? !type.includes('text/html') : type.includes('text/html'))) {
      const copy = response.clone();
      const stored = caches.open(asset ? STATIC : PAGES).then(cache => cache.put(request, copy));
      return { response, stored };
    }
    return { response };
  });
  event.waitUntil(fresh.then(result => result.stored).catch(() => undefined));
  event.respondWith(cached.then(hit => {
    if (!asset && hit) {
      const age = Date.now() - Date.parse(hit.headers.get('Date') || '');
      if (age >= 0 && age < 120000) return hit;
    }
    return fresh.then(result => result.response);
  }));
});
