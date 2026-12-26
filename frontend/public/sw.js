// Self-cleaning Service Worker: removes legacy Fluxo caches, unregisters itself,
// without navigating away from an in-flight page or checkout.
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
      await self.registration.unregister().catch(() => undefined);
    })(),
  );
});
