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
        <NextScript />
      </body>
    </Html>
  );
}
