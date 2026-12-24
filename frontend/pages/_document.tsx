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
        <script dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.theme=localStorage.getItem('fluxo-theme')==='light'?'light':'dark'}catch(e){document.documentElement.dataset.theme='dark'}` }} />
        <script dangerouslySetInnerHTML={{ __html: `document.addEventListener('click',function(e){if(window.__FLUXO_HYDRATED__)return;var t=e.target;if(!t||!t.closest)return;var n=t.closest('[data-need-id]');if(n){window.__FLUXO_PENDING_NEED__=n.getAttribute('data-need-id');return;}var b=t.closest('[data-budget-id]');if(b){window.__FLUXO_PENDING_BUDGET__=b.getAttribute('data-budget-id');}},true);` }} />
        <script dangerouslySetInnerHTML={{ __html: `
          (function () {
            var path = location.pathname;
            if (path !== '/' && path !== '/products' && !path.startsWith('/products/')) return;
            var controller = new AbortController();
            var timer = setTimeout(function () { controller.abort(); }, 10000);
            window.__priceStart = performance.now();
            window.__priceRequest = fetch('/api/v1/products/catalog-prices', {
              cache: 'no-store', credentials: 'omit', signal: controller.signal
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
