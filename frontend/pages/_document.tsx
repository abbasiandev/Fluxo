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
      </Head>
      <body>
        <Main />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var w=window;if(w.__FLUXO_GATE_BOOTSTRAPPED__)return;w.__FLUXO_GATE_BOOTSTRAPPED__=true;var postFetchTimer=null;var dismissed=false;var CACHE_KEY='fluxo_live_prices_v1';var TTL=1800000;function dismiss(){if(dismissed)return;dismissed=true;w.__FLUXO_GATE_DISMISSED__=true;if(postFetchTimer){clearTimeout(postFetchTimer);postFetchTimer=null;}var el=document.getElementById('fluxo-live-price-gate');if(el){el.style.opacity='0';el.style.visibility='hidden';el.style.pointerEvents='none';}}var p=location.pathname||'/';var isPricePage=(p==='/'||p==='/products'||p.indexOf('/products/')===0);var cached=null;try{var raw=sessionStorage.getItem(CACHE_KEY);if(raw){var obj=JSON.parse(raw);if(obj&&obj.prices&&typeof obj.prices==='object'&&Object.keys(obj.prices).length>0&&obj.ts&&(Date.now()-obj.ts)<TTL){cached=obj.prices;}}}catch(e){}var hardTimer=setTimeout(dismiss,2800);w.__FLUXO_DISMISS_GATE__=dismiss;w.__FLUXO_CLEAR_GATE_TIMER__=function(){clearTimeout(hardTimer);if(postFetchTimer){clearTimeout(postFetchTimer);postFetchTimer=null;}};if(cached){clearTimeout(hardTimer);dismiss();w.__FLUXO_PRICES_MS__=0;w.__FLUXO_PRICE_FETCH__=Promise.resolve(cached);return;}if(!isPricePage){clearTimeout(hardTimer);dismiss();}try{var t0=Date.now();var ctrl=typeof AbortController!=='undefined'?new AbortController():null;var abortTimer=ctrl?setTimeout(function(){try{ctrl.abort();}catch(e){}},2300):null;w.__FLUXO_PRICE_FETCH__=fetch('/api/v1/products/catalog-prices',{method:'GET',cache:'no-store',credentials:'omit',signal:ctrl?ctrl.signal:undefined}).then(function(r){if(abortTimer)clearTimeout(abortTimer);w.__FLUXO_PRICES_MS__=Date.now()-t0;if(!r||!r.ok)return{};return r.json().then(function(d){if(d&&d.prices&&typeof d.prices==='object'&&Object.keys(d.prices).length>0){try{sessionStorage.setItem(CACHE_KEY,JSON.stringify({prices:d.prices,ts:Date.now()}));}catch(e){}return d.prices;}return{};}).catch(function(){return{};});}).catch(function(){if(abortTimer)clearTimeout(abortTimer);w.__FLUXO_PRICES_MS__=Date.now()-t0;return{};}).then(function(prices){if(!w.__FLUXO_HYDRATED__&&!dismissed){postFetchTimer=setTimeout(dismiss,500);}return prices;});}catch(e){w.__FLUXO_PRICE_FETCH__=Promise.resolve({});if(!w.__FLUXO_HYDRATED__){postFetchTimer=setTimeout(dismiss,500);}}})();`,
          }}
        />
        <NextScript />
      </body>
    </Html>
  );
}
