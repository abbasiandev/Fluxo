import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="fa" dir="rtl" suppressHydrationWarning>
      <Head>
        <link
          rel="preload"
          href="/fonts/vazirmatn-arabic.woff2?v=2"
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

            var bootErrors = [];
            function pushBootErr(msg) {
              if (bootErrors.length < 6) bootErrors.push(String(msg || '').slice(0, 120));
            }
            window.addEventListener('unhandledrejection', function (event) {
              if (window.__FLUXO_HYDRATED__) return;
              var reason = event && event.reason;
              pushBootErr('REJ:' + (reason && reason.message ? reason.message : reason));
            });

            window.addEventListener('error', function (event) {
              var el = event.target;
              if (!window.__FLUXO_HYDRATED__) {
                if (el && (el.tagName === 'SCRIPT' || el.tagName === 'LINK')) {
                  var rawSrc = el.src || el.href || '';
                  pushBootErr('RES_ERR:' + el.tagName + ':' + rawSrc.replace(location.origin, '').slice(0, 90));
                } else if (event && event.message) {
                  pushBootErr('JS_ERR:' + event.message);
                }
              }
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

            setTimeout(function () {
              if (window.__FLUXO_HYDRATED__) return;
              try {
                var resEntries = (performance.getEntriesByType && performance.getEntriesByType('resource')) || [];
                var done = {};
                var slowOrZero = [];
                for (var r = 0; r < resEntries.length; r++) {
                  var re = resEntries[r];
                  var rn = re.name || '';
                  if (rn.indexOf('/_next/static/') === -1) continue;
                  var sp = rn.replace(location.origin, '');
                  done[sp] = true;
                  if ((re.transferSize === 0 && re.encodedBodySize === 0) || re.duration > 2000) {
                    slowOrZero.push(sp.split('/').pop() + ':' + Math.round(re.duration || 0) + 'ms');
                  }
                }
                var els = document.querySelectorAll('script[src],link[rel="stylesheet"][href]');
                var missing = [];
                for (var j = 0; j < els.length; j++) {
                  var u = els[j].src || els[j].href || '';
                  if (u.indexOf('/_next/static/') === -1) continue;
                  var up = u.replace(location.origin, '');
                  if (!done[up]) missing.push(up.split('/').pop());
                }
                var ua = navigator.userAgent || '';
                var os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : 'Other';
                var payload = JSON.stringify({
                  kind: 'error',
                  route: location.pathname || '/',
                  error: {
                    source: 'frontend_js',
                    route: location.pathname || '/',
                    message: ('BOOT_STALL rs=' + document.readyState + ' missing=' + missing.join(',') + ' errs=' + bootErrors.join('|')).slice(0, 480),
                    stack: JSON.stringify({
                      missing: missing,
                      slowOrZero: slowOrZero.slice(0, 8),
                      errs: bootErrors,
                      resCount: resEntries.length,
                      ua: ua.slice(0, 140),
                      sw: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller)
                    }).slice(0, 1500),
                    device: (window.innerWidth <= 768 ? 'mobile' : 'desktop') + '/' + os + '/' + window.innerWidth + 'px',
                    connection_type: (navigator.connection && navigator.connection.effectiveType) || undefined
                  }
                });
                var sent = false;
                if (navigator.sendBeacon) {
                  try { sent = navigator.sendBeacon('/api/v1/telemetry/beacon', payload); } catch (e) {}
                }
                if (!sent) {
                  fetch('/api/v1/telemetry/beacon', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: payload,
                    keepalive: true
                  }).catch(function () {});
                }
              } catch (e) {}
            }, 6000);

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
