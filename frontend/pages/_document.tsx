import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="fa" dir="rtl" suppressHydrationWarning>
      <Head>
        <link
          rel="preload"
          href="/fonts/vazirmatn-arabic.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <script dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.theme=localStorage.getItem('fluxo-theme')==='light'?'light':'dark'}catch(e){document.documentElement.dataset.theme='dark'}` }} />
        <script dangerouslySetInnerHTML={{ __html: `document.addEventListener('click',function(e){if(window.__FLUXO_HYDRATED__)return;var t=e.target;if(!t||!t.closest)return;var n=t.closest('[data-need-id]');if(n){window.__FLUXO_PENDING_NEED__=n.getAttribute('data-need-id');return;}var b=t.closest('[data-budget-id]');if(b){window.__FLUXO_PENDING_BUDGET__=b.getAttribute('data-budget-id');}},true);` }} />
        <script dangerouslySetInnerHTML={{ __html: `
          (function () {
            try {
              if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
                navigator.serviceWorker.getRegistrations().then(function (regs) {
                  for (var i = 0; i < regs.length; i++) {
                    regs[i].unregister().catch(function () {});
                  }
                }).catch(function () {});
              }
              if (window.caches && caches.keys) {
                caches.keys().then(function (keys) {
                  for (var i = 0; i < keys.length; i++) {
                    if (keys[i].indexOf('fluxo-') === 0) {
                      caches.delete(keys[i]).catch(function () {});
                    }
                  }
                }).catch(function () {});
              }
            } catch (e) {}

            window.addEventListener('error', function (event) {
              var el = event.target;
              if (!el || el.tagName !== 'SCRIPT' || !el.src || el.src.indexOf('/_next/static/') === -1) return;
              try {
                var key = 'fluxo_chunk_reload_at';
                var last = Number(sessionStorage.getItem(key) || '0');
                if (Date.now() - last < 60000) return;
                sessionStorage.setItem(key, String(Date.now()));
              } catch (e) { return; }
              var reload = function () { location.reload(); };
              var tasks = [];
              if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
                tasks.push(
                  navigator.serviceWorker.getRegistrations().then(function (regs) {
                    return Promise.all(regs.map(function (reg) { return reg.unregister().catch(function () {}); }));
                  }).catch(function () {})
                );
              }
              if (window.caches && caches.keys) {
                tasks.push(
                  caches.keys().then(function (keys) {
                    return Promise.all(keys.filter(function (k) { return k.indexOf('fluxo-') === 0; }).map(function (k) { return caches.delete(k).catch(function () {}); }));
                  }).catch(function () {})
                );
              }
              if (tasks.length) {
                Promise.all(tasks).then(reload, reload);
              } else {
                reload();
              }
            }, true);

            var path = location.pathname;
            if (path !== '/' && path !== '/products' && path.indexOf('/products/') !== 0) return;
            try {
              var raw = sessionStorage.getItem('fluxo_live_prices_v2');
              if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && parsed.ts && parsed.prices && Date.now() - parsed.ts < 1800000 && Object.keys(parsed.prices).length > 0) {
                  return;
                }
              }
            } catch (e) {}

            var controller = new AbortController();
            var timer = setTimeout(function () { controller.abort(); }, 8000);
            window.__priceStart = performance.now();
            window.__priceRequest = fetch('/api/v1/products/catalog-prices', {
              cache: 'no-store', credentials: 'omit', priority: 'low', signal: controller.signal
            }).then(function (r) { return r.ok ? r.json() : null; })
              .catch(function () { return null; })
              .finally(function () { clearTimeout(timer); window.__FLUXO_PRICES_MS__ = performance.now() - window.__priceStart; });
          })();
        ` }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
