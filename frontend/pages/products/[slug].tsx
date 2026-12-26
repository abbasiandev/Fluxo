import { Amount, usePrices } from '@/components/LivePrices';
import React, { useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { GetStaticProps, GetStaticPaths } from 'next';
import Image from 'next/image';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { NavigationBar, Footer } from '@/components/Layout';
import { DeferredImg } from '@/components/DeferredImg';
import { categoryLabels } from '@/components/Products/Product3DCard';
import type { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import {
  BUSINESS_PROFILE,
  DELIVERY_MODE_LABEL,
  ENAMAD_VERIFY_URL,
  SITE_URL,
  SUPPORT_HOURS_LABEL,
  SUPPORT_URL,
} from '@/lib/constants';
import { getPlanVariants } from '@/lib/plan-variants';
import { getProductDeliveryMeta } from '@/lib/product-meta';
import { applyCatalogPriceOverrides } from '@/lib/live-prices';

const PurchaseModal = dynamic(
  () => import('@/components/Purchase/PurchaseModal').then((mod) => mod.PurchaseModal),
  { ssr: false },
);

interface ProductDetailPageProps {
  product: Product;
  alternatives: Product[];
}

/**
 * Product Detail Page
 * Shows full product information and purchase options
 */
const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ product, alternatives }) => {
  const router = useRouter();
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [confirmingPrice, setConfirmingPrice] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<'1m' | '3m' | '6m'>('1m');
  const { prices, status, ensureLivePrices } = usePrices();
  const [displayedProduct, ...liveAlternatives] = useMemo(
    () => applyCatalogPriceOverrides([product, ...alternatives], prices || {}),
    [product, alternatives, prices],
  );
  const ready = status === 'live' && Boolean(prices?.[product.slug]);
  const handleOpenPurchase = async () => {
    if (ready) {
      setIsPurchaseModalOpen(true);
      return;
    }
    setConfirmingPrice(true);
    try {
      await ensureLivePrices();
    } finally {
      setConfirmingPrice(false);
      setIsPurchaseModalOpen(true);
    }
  };
  const planVariants = useMemo(() => getPlanVariants(displayedProduct), [displayedProduct]);
  const activeVariant = useMemo(
    () => planVariants.find((variant) => variant.id === selectedVariantId) ?? planVariants[0] ?? null,
    [planVariants, selectedVariantId],
  );
  const effectivePrice = activeVariant ? activeVariant.price : displayedProduct.price;
  const effectiveDuration = activeVariant ? activeVariant.durationLabel : displayedProduct.duration;

  const deliveryMeta = useMemo(() => getProductDeliveryMeta(displayedProduct), [displayedProduct]);
  const quickConsultUrl = useMemo(
    () =>
      `${SUPPORT_URL}?text=${encodeURIComponent(
        `سلام، قبل از خرید اشتراک «${displayedProduct.name}» (${displayedProduct.nameEn})${activeVariant ? ` — پلن ${activeVariant.label}` : ''} یک سوال دارم.`,
      )}`,
    [displayedProduct.name, displayedProduct.nameEn, activeVariant],
  );

  const productFaqs = useMemo(
    () => [
      {
        q: 'فعال‌سازی این اشتراک چطور انجام می‌شود؟',
        a: `این اشتراک به‌صورت «${deliveryMeta.activationBadge}» ارائه می‌شود و در صورت نیاز به ایمیل شخصی، قبل از شروع فرآیند با شما هماهنگ می‌گردد.`,
      },
      {
        q: 'نحوه تحویل و فعال‌سازی سفارش چگونه است؟',
        a: `پس از ثبت و تایید سفارش، پشتیبانی فلوکسو در ساعات پاسخگویی (${SUPPORT_HOURS_LABEL}) با شما هماهنگ کرده و اشتراک را فعال و تحویل می‌دهد.`,
      },
      {
        q: 'اگر در طول دوره مشکلی پیش بیاید چه می‌شود؟',
        a: 'تمامی اشتراک‌ها دارای ضمانت بازگشت وجه تا فعال‌سازی و پشتیبانی در طول دوره هستند. جزئیات کامل در صفحه قوانین و ضمانت قرار دارد.',
      },
    ],
    [deliveryMeta.activationBadge],
  );

  const productStructuredData = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `${displayedProduct.name} (${displayedProduct.nameEn})`,
      description: displayedProduct.description,
      image: `${SITE_URL}${displayedProduct.brandLogoPath}`,
      brand: { '@type': 'Brand', name: displayedProduct.nameEn },
      sku: displayedProduct.slug,
      offers: {
        '@type': 'Offer',
        url: `${SITE_URL}/products/${displayedProduct.slug}/`,
        priceCurrency: 'IRR',
        price: Math.round(effectivePrice * 10),
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: 'فلوکسو | Fluxo' },
      },
    }),
    [displayedProduct, effectivePrice],
  );

  const breadcrumbStructuredData = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'خانه', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'کاتالوگ اکانت‌ها', item: `${SITE_URL}/products/` },
        {
          '@type': 'ListItem',
          position: 3,
          name: displayedProduct.name,
          item: `${SITE_URL}/products/${displayedProduct.slug}/`,
        },
      ],
    }),
    [displayedProduct.name, displayedProduct.slug],
  );

  const faqStructuredData = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: productFaqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    }),
    [productFaqs],
  );

  if (router.isFallback) {
    return <div>در حال بارگذاری...</div>;
  }

  const discountPercentage = displayedProduct.originalPrice
    ? Math.round(((displayedProduct.originalPrice - displayedProduct.price) / displayedProduct.originalPrice) * 100)
    : 0;

  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{displayedProduct.name} - فلوکسو</title>
        <meta name="description" content={displayedProduct.description} />
        <meta property="og:title" content={`${displayedProduct.name} - فلوکسو`} key="og:title" />
        <meta property="og:description" content={displayedProduct.description} key="og:description" />
        <meta property="og:image" content={`${SITE_URL}${displayedProduct.brandLogoPath}`} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productStructuredData) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbStructuredData) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }}
        />
      </Head>

      <NavigationBar />

         <main id="main-content" tabIndex={-1} className="product-detail-page rive-product-page">
        {/* Hero Section */}
        <section className="product-hero">
          <div className="hero-container">
            <div className="hero-content">
              {/* Back Link */}
              <Link href="/products" prefetch={false} className="back-button">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path
                    d="M12 4L6 10L12 16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                بازگشت به کاتالوگ
              </Link>

              <div className="hero-grid">
                {/* Product Image */}
                <div className="product-image-container">
                    <div className="product-icon-large">
                      <Image
                         src={asset(displayedProduct.brandLogoPath)}
                         alt={displayedProduct.name}
                        width={200}
                        height={200}
                        className="brand-icon"
                      />
                    </div>
                    {ready && displayedProduct.hasDiscount && (
                      <div className="discount-badge-large">
                        <span>{discountPercentage}%</span>
                        <span>تخفیف</span>
                      </div>
                    )}
                </div>

                {/* Product Info */}
                <div className="product-info">
                    <div className="category-badge">{categoryLabels[displayedProduct.category] || displayedProduct.category}</div>
                    <span className="catalog-english" dir="ltr">{displayedProduct.nameEn}</span>
                    <h1 className="product-title">{displayedProduct.name}</h1>
                    
                    <p className="product-description">{displayedProduct.description}</p>

                    {/* Plan Variant Selector */}
                    {planVariants.length > 0 && (
                      <div className="plan-variant-selector" role="group" aria-label="انتخاب مدت اشتراک">
                        <span className="plan-variant-heading">انتخاب مدت اشتراک:</span>
                        <div className="plan-variant-grid">
                          {planVariants.map((variant) => {
                            const active = activeVariant?.id === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                aria-pressed={active}
                                className={`plan-variant-card ${active ? 'is-active' : ''}`}
                                onClick={() => setSelectedVariantId(variant.id)}
                              >
                                <div className="plan-variant-top">
                                  <strong>{variant.label}</strong>
                                  {variant.badge && <span className="plan-variant-badge">{variant.badge}</span>}
                                </div>
                                <span className="plan-variant-price">
                                  <Amount value={variant.monthlyPrice} slug={product.slug} /> تومان / ماه
                                </span>
                                {variant.savings > 0 && (
                                  <small className="plan-variant-saving">
                                    صرفه‌جویی <Amount value={variant.savings} slug={product.slug} /> تومان
                                  </small>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Pricing */}
                    <div className="pricing-section">
                      {ready && displayedProduct.hasDiscount && displayedProduct.originalPrice && !activeVariant?.discountPercent && (
                        <span className="original-price">
                          {displayedProduct.originalPrice.toLocaleString('fa-IR')} تومان
                        </span>
                      )}
                      {ready && activeVariant && activeVariant.savings > 0 && (
                        <span className="original-price">
                          {(displayedProduct.price * activeVariant.months).toLocaleString('fa-IR')} تومان
                        </span>
                      )}
                      <div className="current-price">
                        <span className="price-amount">
                          <Amount value={effectivePrice} slug={product.slug} />
                        </span>
                        <span className="price-currency">تومان</span>
                        <span className="price-period">/ {effectiveDuration}</span>
                      </div>
                      <p className="product-price-note">
                        اکانت رسمی و قانونی — محاسبه‌شده با نرخ روز دلار (بدون ریسک مسدودی اکانت‌های اشتراکی یا غیرقانونی)
                      </p>
                    </div>

                    {/* Purchase Actions */}
                    <div className="product-cta-row">
                      <button
                        type="button"
                        disabled={confirmingPrice}
                        onClick={handleOpenPurchase}
                        className="purchase-button"
                      >
                        {confirmingPrice ? "در حال تایید قیمت روز…" : "انتخاب و ثبت سفارش"} <span aria-hidden="true">↙</span>
                      </button>
                      <a
                        href={quickConsultUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="consult-button"
                      >
                        مشاوره سریع در تلگرام <span aria-hidden="true">↗</span>
                      </a>
                    </div>

                    {/* Trust Indicators */}
                    <div className="trust-indicators">
                      <div className="trust-item">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                          <path d="M9 12l2 2 4-4" />
                          <circle cx="12" cy="12" r="9" />
                        </svg>
                        <span>ضمانت بازگشت وجه تا فعال‌سازی</span>
                      </div>
                      <div className="trust-item">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                        <span>{DELIVERY_MODE_LABEL}</span>
                      </div>
                      <a
                        href={ENAMAD_VERIFY_URL}
                        referrerPolicy="origin"
                        target="_blank"
                        className="trust-item trust-item-link"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                          <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
                          <path d="m9 12 2 2 4-4" />
                        </svg>
                        <span>دارای اینماد رسمی ↗</span>
                      </a>
                    </div>
                  </div>
              </div>
            </div>
          </div>
        </section>

        {/* Article 33 Pre-Purchase Transparency Box */}
        <section className="before-buy-section site-container" aria-labelledby="before-buy-title">
          <h2 id="before-buy-title" className="specs-section-title">اطلاعات ضروری پیش از خرید (شفافیت معامله)</h2>
          <div className="before-buy-grid enamad-disclosure-grid">
            <article className="before-buy-card">
              <span>۰۱ · هویت عرضه‌کننده</span>
              <h3>فروشگاه اینترنتی {BUSINESS_PROFILE.brandNameFa} ({BUSINESS_PROFILE.domain})</h3>
              <p>
                دارای نماد اعتماد الکترونیکی شناسه <strong dir="ltr">{BUSINESS_PROFILE.enamadId}</strong>.{' '}
                <Link href="/about" prefetch={false} className="order-policy-link">مشاهده شناسنامه کسب‌وکار ←</Link>
              </p>
            </article>
            <article className="before-buy-card">
              <span>۰۲ · نوع خدمت و حریم خصوصی</span>
              <h3>{deliveryMeta.activationBadge}</h3>
              <p>اشتراک دیجیتال رسمی با حفظ کامل حریم خصوصی، داده‌ها و تاریخچه گفت‌وگوهای شما (بدون اشتراک‌گذاری با دیگران).</p>
            </article>
            <article className="before-buy-card">
              <span>۰۳ · قیمت نهایی و هزینه‌های جانبی</span>
              <h3>بدون هزینه پنهان (مالیات و ارسال: ۰ تومان)</h3>
              <p>مبلغ نمایش‌داده‌شده در صفحه محصول، قیمت نهایی قابل پرداخت به تومان است و هیچ هزینه اضافه یا ارسال دیجیتال دریافت نمی‌شود.</p>
            </article>
            <article className="before-buy-card">
              <span>۰۴ · نحوه تحویل دیجیتال</span>
              <h3>{DELIVERY_MODE_LABEL}</h3>
              <p>تحویل به‌صورت کاملاً الکترونیکی پس از تایید سفارش و هماهنگی پشتیبانی در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) انجام می‌شود.</p>
            </article>
            <article className="before-buy-card">
              <span>۰۵ · لغو، انصراف و بازگشت وجه</span>
              <h3>ضمانت ۱۰۰٪ پیش از فعال‌سازی</h3>
              <p>پیش از شروع فعال‌سازی، امکان لغو و استرداد کامل وجه (۴۸ تا ۷۲ ساعت کاری) وجود دارد. پس از تحویل سالم دیجیتال، انصراف سلیقه‌ای ممکن نیست؛ در صورت مغایرت یا اختلال فنی، تعویض یا عودت کامل تضمین می‌شود.</p>
            </article>
            <article className="before-buy-card">
              <span>۰۶ · پیش‌نیاز فنی و پشتیبانی</span>
              <h3>{deliveryMeta.needsVpn ? 'نیاز به آی‌پی غیرایرانی' : 'دسترسی آسان'}</h3>
              <p>{deliveryMeta.vpnNote} <Link href="/policy#warranty" prefetch={false} className="order-policy-link">قوانین کامل ←</Link></p>
            </article>
          </div>
        </section>

        {/* Features Section */}
        <section className="product-features">
          <div className="features-container">
            <h2 className="features-title">ویژگی‌های اشتراک</h2>

            <div className="features-grid">
              {displayedProduct.features.map((feature, index) => (
                <div key={index} className="feature-item">
                  <div className="feature-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M5 13l4 4L19 7"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="feature-text">{feature}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Specifications Grid */}
        <section className="product-specs-section site-container" aria-labelledby="specs-title">
          <h2 id="specs-title" className="specs-section-title">مشخصات اشتراک و تحویل</h2>
          <div className="specs-grid">
            {displayedProduct.specifications.map((spec) => (
              <div key={spec.label} className="spec-card">
                <span className="spec-label">{spec.label}</span>
                <strong className="spec-value">{spec.value}</strong>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="how-it-works">
          <div className="how-container">
            <h2 className="how-title">نحوه خرید و دریافت در ۳ قدم</h2>

            <div className="steps-grid compact-three-steps">
              <div className="step-card">
                <div className="step-number">۰۱</div>
                <h3 className="step-title">ثبت سفارش و دریافت کد پیگیری</h3>
                <p className="step-description">
                  دکمه ثبت سفارش را بزنید تا کد پیگیری اختصاصی ساخته شود و سفارش را آنلاین در سایت یا از طریق تلگرام ثبت کنید.
                </p>
              </div>

              <div className="step-card">
                <div className="step-number">۰۲</div>
                <h3 className="step-title">هماهنگی و فعال‌سازی اشتراک</h3>
                <p className="step-description">
                  پس از تایید سفارش، اشتراک {displayedProduct.nameEn} با هماهنگی کامل فعال می‌شود.
                </p>
              </div>

              <div className="step-card">
                <div className="step-number">۰۳</div>
                <h3 className="step-title">ضمانت و پشتیبانی در طول دوره</h3>
                <p className="step-description">
                  در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) پشتیبانی فلوکسو برای پاسخگویی و تمدید همراه شماست.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Product FAQ */}
        <section className="product-faq-section site-container" aria-labelledby="product-faq-title">
          <h2 id="product-faq-title" className="specs-section-title">سوالات متداول درباره {displayedProduct.nameEn}</h2>
          <div className="faq-list">
            {productFaqs.map((item) => (
              <details key={item.q} className="faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Similar Alternatives */}
        {liveAlternatives.length > 0 && (
          <section className="similar-products-section site-container" aria-labelledby="similar-title">
            <h2 id="similar-title" className="specs-section-title">گزینه‌های مشابه برای مقایسه</h2>
            <div className="similar-grid">
              {liveAlternatives.map((item) => (
                <Link key={item.id} href={`/products/${item.slug}`} prefetch={false} className="similar-card">
                  <div className="similar-card-top">
                    <div className="catalog-logo">
                      <DeferredImg src={asset(item.brandLogoPath)} width={38} height={38} alt="" />
                    </div>
                    <span dir="ltr" className="catalog-english">{item.nameEn}</span>
                  </div>
                  <h3>{item.name}</h3>
                  <div className="similar-price">
                    <strong><Amount value={item.price} slug={item.slug} /> تومان</strong>
                    <span>مقایسه و مشاهده ←</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />

      {/* Sticky Mobile Purchase Bar */}
      <div className="product-sticky-cta" dir="rtl">
        <div className="product-sticky-info">
          <span dir="ltr">{displayedProduct.nameEn}{activeVariant && activeVariant.months > 1 ? ` · ${activeVariant.months}m` : ''}</span>
          <strong><Amount value={effectivePrice} slug={product.slug} /> تومان</strong>
        </div>
        <button
          type="button"
          className="site-button product-sticky-btn"
          disabled={confirmingPrice}
          onClick={handleOpenPurchase}
        >
          {confirmingPrice ? "در حال تایید قیمت روز…" : "انتخاب و ثبت سفارش"}
        </button>
      </div>

      {/* Purchase Modal */}
      {isPurchaseModalOpen && (
        <PurchaseModal
          product={displayedProduct}
          selectedPlan={
            activeVariant
              ? {
                  label: activeVariant.label,
                  durationLabel: activeVariant.durationLabel,
                  price: activeVariant.price,
                }
              : undefined
          }
          onClose={() => setIsPurchaseModalOpen(false)}
        />
      )}

      <style jsx>{`
        .product-detail-page {
          padding-top: 84px;
          min-height: 100vh;
          background: var(--site-bg);
          color: var(--site-ink);
        }

        .product-hero {
          padding: clamp(32px, 5vw, 64px) 0;
          background: radial-gradient(ellipse at 50% 0, var(--site-glow), transparent 65%);
        }

        .hero-container {
          max-width: 1328px;
          margin: 0 auto;
          padding-inline: var(--site-gutter);
        }

        .back-button {
          margin-bottom: 28px;
        }

        .hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
          gap: clamp(28px, 5vw, 64px);
          align-items: center;
        }

        .product-image-container {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .product-icon-large {
          width: min(100%, 300px);
          aspect-ratio: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #ffffff;
          border: 1px solid var(--site-line);
          border-radius: 24px;
          padding: 36px;
          box-shadow: var(--site-shadow);
        }

        .brand-icon {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .discount-badge-large {
          position: absolute;
          top: -12px;
          right: max(calc(50% - 160px), 0px);
          min-width: 72px;
          height: 72px;
          padding: 8px;
          background: var(--site-accent);
          border-radius: 999px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: #171713;
          font-family: var(--site-body);
          font-weight: 800;
          line-height: 1.2;
        }

        .discount-badge-large span:first-child {
          font-size: 18px;
        }

        .discount-badge-large span:last-child {
          font-size: 11px;
        }

        .product-info {
          display: flex;
          flex-direction: column;
          gap: 16px;
          min-width: 0;
        }

        .product-info :global(.catalog-english) {
          margin-bottom: -8px;
        }

        .category-badge {
          display: inline-block;
          padding: 6px 14px;
          background: var(--site-raised);
          border: 1px solid var(--site-line);
          color: var(--site-accent-text);
          font-family: var(--site-body);
          font-size: 12px;
          font-weight: 600;
          border-radius: 99px;
          width: fit-content;
        }

        .product-title {
          font-family: var(--site-body);
          font-size: clamp(24px, 3.2vw, 36px);
          font-weight: 800;
          color: var(--site-ink);
          margin: 0;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .product-description {
          font-family: var(--site-body);
          font-size: 16px;
          color: var(--site-muted);
          line-height: 1.95;
          margin: 0;
        }

        .pricing-section {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 20px 22px;
          background: var(--site-surface);
          border: 1px solid var(--site-line);
          border-radius: var(--site-radius);
        }

        .original-price {
          font-family: var(--site-body);
          font-size: 14px;
          color: var(--site-muted);
          text-decoration: line-through;
        }

        .current-price {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 8px;
          font-family: var(--site-body);
        }

        .price-amount {
          font-size: clamp(26px, 3.4vw, 36px);
          font-weight: 800;
          color: var(--site-accent-text);
        }

        .price-currency,
        .price-period {
          font-size: 14px;
          color: var(--site-muted);
        }

        .purchase-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          flex: 1;
          min-width: 220px;
          min-height: 54px;
          padding: 14px 28px;
          background: var(--site-accent);
          color: #171713;
          font-family: var(--site-body);
          font-size: 15px;
          font-weight: 700;
          border: 1px solid var(--site-accent);
          border-radius: 99px;
          cursor: pointer;
          transition: transform 0.2s ease, background 0.2s ease;
        }

        .purchase-button:hover:not(:disabled) {
          background: #ffdf58;
          transform: translateY(-2px);
        }

        .purchase-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .trust-indicators {
          display: flex;
          gap: 10px 18px;
          flex-wrap: wrap;
        }

        .trust-item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted);
        }

        .trust-item svg {
          color: var(--site-accent-text);
          flex-shrink: 0;
        }

        .product-features {
          padding: 48px 0;
          background: var(--site-bg);
        }

        .features-container {
          max-width: 1328px;
          margin: 0 auto;
          padding-inline: var(--site-gutter);
        }

        .features-title,
        .how-title {
          font: 400 clamp(26px, 3.6vw, 40px)/1.4 var(--site-display);
          color: var(--site-ink);
          text-align: center;
          margin: 0 0 28px;
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap: 14px;
        }

        .feature-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 16px 18px;
          background: var(--site-surface);
          border: 1px solid var(--site-line);
          border-radius: 16px;
          transition: border-color 0.2s ease;
        }

        .feature-item:hover {
          border-color: var(--site-accent-text);
        }

        .feature-icon {
          flex-shrink: 0;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--site-accent);
          color: #171713;
          border-radius: 99px;
        }

        .feature-icon svg {
          width: 16px;
          height: 16px;
        }

        .feature-text {
          font-family: var(--site-body);
          font-size: 14px;
          line-height: 1.7;
          color: var(--site-ink);
        }

        .how-it-works {
          padding: 48px 0;
          background: var(--site-bg);
          border-top: 1px solid var(--site-line);
        }

        .how-container {
          max-width: 1328px;
          margin: 0 auto;
          padding-inline: var(--site-gutter);
        }

        .steps-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 16px;
        }

        .step-card {
          background: var(--site-surface);
          border: 1px solid var(--site-line);
          padding: 24px;
          border-radius: var(--site-radius);
          text-align: right;
          transition: border-color 0.2s ease;
        }

        .step-card:hover {
          border-color: var(--site-accent-text);
        }

        .step-number {
          color: var(--site-accent-text);
          font-family: ui-monospace, SFMono-Regular, monospace;
          font-size: 13px;
          font-weight: 700;
          margin-bottom: 12px;
        }

        .step-title {
          font-family: var(--site-body);
          font-size: 17px;
          font-weight: 700;
          color: var(--site-ink);
          margin: 0 0 8px;
        }

        .step-description {
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted);
          line-height: 1.95;
          margin: 0;
        }

        @media (max-width: 768px) {
          .hero-grid {
            grid-template-columns: 1fr;
            gap: 24px;
          }

          .product-icon-large {
            width: 200px;
            padding: 24px;
          }

          .features-grid,
          .steps-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .purchase-button:hover:not(:disabled) {
            transform: none;
          }
        }
      `}</style>
    </div>
  );
};

export const getStaticPaths: GetStaticPaths = async () => {
  const { products } = await import('@/data/products');
  const paths = products.map((product) => ({
    params: { slug: product.slug },
  }));

  return {
    paths,
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps<ProductDetailPageProps> = async ({ params }) => {
  const { products, getProductBySlug } = await import('@/data/products');
  const product = getProductBySlug(params?.slug as string);

  if (!product) {
    return {
      notFound: true,
    };
  }

  const alternatives = products
    .filter((item) => item.category === product.category && item.id !== product.id)
    .slice(0, 3);

  return {
    props: {
      product,
      alternatives,
    },
  };
};

export default ProductDetailPage;
