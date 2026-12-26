// Self-cleaning Service Worker: removes legacy Fluxo caches and unregisters itself
// so navigations and immutable assets run natively without SW startup overhead or fetch errors.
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
      try {
        await self.clients.claim();
      } catch {
        // Ignore claim errors.
      }
      try {
        await self.registration.unregister();
      } catch {
        // Ignore unregister errors.
      }
    })(),
  );
});
