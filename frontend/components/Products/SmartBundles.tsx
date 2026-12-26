import { Amount, usePrices } from '@/components/LivePrices';
import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { DeferredImg } from '@/components/DeferredImg';
import { resolveBundles, ResolvedBundle } from '@/lib/bundles';

const PurchaseModal = dynamic(
  () => import('@/components/Purchase/PurchaseModal').then((mod) => mod.PurchaseModal),
  { ssr: false },
);

export function SmartBundles({ products }: { products: Product[] }) {
  const { prices, status, ensureLivePrices } = usePrices();
  const bundles = useMemo(() => resolveBundles(products), [products]);
  const [selectedBundle, setSelectedBundle] = useState<ResolvedBundle | null>(null);
  const [confirmingBundleId, setConfirmingBundleId] = useState<string | null>(null);

  if (bundles.length === 0) return null;

  const handleSelectBundle = async (bundle: ResolvedBundle) => {
    const liveReady = status === 'live' && bundle.items.every((item) => Boolean(prices?.[item.slug]));
    if (liveReady) {
      setSelectedBundle(bundle);
      return;
    }
    setConfirmingBundleId(bundle.id);
    try {
      await ensureLivePrices();
    } finally {
      setConfirmingBundleId(null);
      setSelectedBundle(bundle);
    }
  };

  return (
    <section id="bundles" className="smart-bundles-section site-container" aria-labelledby="bundles-title">
      <div className="catalog-heading-compact">
        <span className="eyebrow">پک‌های ترکیبی · ۳٪ تخفیف ویژه</span>
        <h2 id="bundles-title">دو ابزار مکمل، <span className="accent-text">با هزینه کمتر.</span></h2>
        <p>اگر برای کار روزانه‌تان به بیش از یک اشتراک نیاز دارید، با پک‌های پیشنهادی فلوکسو ۳٪ کمتر پرداخت کنید.</p>
      </div>

      <div className="bundle-grid">
        {bundles.map((bundle) => {
          const busy = confirmingBundleId === bundle.id;
          return (
            <article key={bundle.id} className="bundle-card">
              <div className="bundle-card-top">
                <div className="bundle-logos">
                  <DeferredImg src={asset(bundle.items[0].brandLogoPath)} width={38} height={38} alt={bundle.items[0].nameEn} />
                  <span className="bundle-plus" aria-hidden="true">+</span>
                  <DeferredImg src={asset(bundle.items[1].brandLogoPath)} width={38} height={38} alt={bundle.items[1].nameEn} />
                </div>
                <span className="bundle-savings-pill">{bundle.discountPercent}٪ تخفیف پک</span>
              </div>

              <span className="bundle-highlight">{bundle.highlightBadge}</span>
              <h3>{bundle.title}</h3>
              <p>{bundle.subtitle}</p>

              <ul className="bundle-items-list">
                {bundle.items.map((item) => (
                  <li key={item.id}>
                    <Link href={`/products/${item.slug}`} prefetch={false} dir="ltr">{item.nameEn}</Link>
                    <span><Amount value={item.price} slug={item.slug} /> تومان</span>
                  </li>
                ))}
              </ul>

              <div className="bundle-price-box">
                <div>
                  <del>{bundle.originalTotal.toLocaleString('fa-IR')} تومان</del>
                  <strong>{bundle.bundlePrice.toLocaleString('fa-IR')} <span>تومان</span></strong>
                </div>
                <small>صرفه‌جویی {bundle.savings.toLocaleString('fa-IR')} تومان</small>
              </div>

              <button
                type="button"
                className="site-button bundle-cta"
                disabled={busy}
                onClick={() => handleSelectBundle(bundle)}
              >
                {busy ? 'در حال تایید قیمت روز…' : 'انتخاب این پک'} <span aria-hidden="true">↙</span>
              </button>
            </article>
          );
        })}
      </div>

      {selectedBundle && (
        <PurchaseModal
          product={selectedBundle.orderProduct}
          onClose={() => setSelectedBundle(null)}
        />
      )}
    </section>
  );
}

export default SmartBundles;
