import Head from 'next/head';
import { useRouter } from 'next/router';
import { startTransition, useEffect, useState } from 'react';
import { NavigationBar, Footer } from '@/components/Layout';
import Catalog from '@/components/Products/Catalog';
import SmartBundles from '@/components/Products/SmartBundles';
import { products } from '@/data/products';
import { loadLiveCatalog } from '@/lib/live-prices';

export default function ProductsPage() {
  const router = useRouter();
  const [liveProducts, setLiveProducts] = useState(products);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      router.prefetch('/products/chatgpt-plus').catch(() => undefined);
      loadLiveCatalog(products)
        .then((updated) => {
          if (!cancelled) startTransition(() => setLiveProducts(updated));
        })
        .catch(() => undefined);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(run, { timeout: 2500 });
    } else {
      timerId = setTimeout(run, 1200);
    }
    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) clearTimeout(timerId);
    };
  }, [router]);

  return (
    <div className="rive-page" dir="rtl">
      <Head>
         <title>کاتالوگ اکانت‌های هوش مصنوعی | فلوکسو</title>
         <meta name="description" content="اکانت‌های هوش مصنوعی فلوکسو را بر اساس کاربرد، قابلیت، مدت و قیمت جست‌وجو و مقایسه کنید." />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="catalog-page">
        <section className="catalog-page-hero site-container" aria-labelledby="catalog-page-title">
           <span className="eyebrow">۰۱ · کاتالوگ فلوکسو</span>
          <h1 id="catalog-page-title">اکانت مناسب برای<br /><span className="accent-text">مسیر شما.</span></h1>
          <p>از دستیارهای متنی تا تصویر، ویدیو، صدا و توسعه؛ قابلیت‌ها و جزئیات هر اکانت را قبل از انتخاب کنار هم ببینید.</p>
        </section>
        <section className="catalog-section site-container" aria-label="فهرست اکانت‌ها">
          <Catalog products={liveProducts} />
        </section>
        <SmartBundles products={liveProducts} />
      </main>
      <Footer />
    </div>
  );
}
