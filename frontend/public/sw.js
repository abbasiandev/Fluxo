// Self-cleaning Service Worker: removes legacy Fluxo caches, unregisters itself,
// and reloads controlled tabs once so browsers stuck on stale cached HTML recover immediately.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => /^fluxo-/.test(key))
            .map((key) => caches.delete(key).catch(() => undefined)),
        );
      } catch {
        // Ignore cache cleanup errors.
      }
      let openClients = [];
      try {
        await self.clients.claim();
        openClients = await self.clients.matchAll({ type: 'window' });
      } catch {
        // Ignore client claim errors.
      }
      try {
        await self.registration.unregister();
      } catch {
        // Ignore unregister errors.
      }
      for (const client of openClients) {
        try {
          if (client && typeof client.navigate === 'function') {
            await client.navigate(client.url);
          }
        } catch {
          // Ignore individual tab navigation failures.
        }
      }
    })(),
  );
});
