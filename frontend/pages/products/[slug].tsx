import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { GetStaticProps, GetStaticPaths } from 'next';
import Image from 'next/image';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { NavigationBar, Footer } from '@/components/Layout';
import { ProductReviews } from '@/components/Products/ProductReviews';
import { ScrollReveal } from '@/components/Animations/ScrollReveal';
import { products, Product, getProductBySlug } from '@/data/products';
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
import { loadLiveCatalog } from '@/lib/live-prices';

const PurchaseModal = dynamic(
  () => import('@/components/Purchase/PurchaseModal').then((mod) => mod.PurchaseModal),
  { ssr: false },
);

interface ProductDetailPageProps {
  product: Product;
}

/**
 * Product Detail Page
 * Shows full product information and purchase options
 */
const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ product }) => {
  const router = useRouter();
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<'1m' | '3m' | '6m'>('1m');
  const [reviewSummary, setReviewSummary] = useState<{ count: number; average: number }>({ count: 0, average: 0 });
  const [liveProduct, setLiveProduct] = useState(product);
  const handleReviewSummary = React.useCallback((summary: { count: number; average: number }) => {
    setReviewSummary(summary);
  }, []);

  useEffect(() => {
    setSelectedVariantId('1m');
    setLiveProduct(product);
  }, [product]);
  const [liveAlternatives, setLiveAlternatives] = useState<Product[]>(() =>
    products
      .filter((item) => item.category === product.category && item.id !== product.id)
      .slice(0, 3),
  );

  useEffect(() => {
    const baseAlternatives = products
      .filter((item) => item.category === product.category && item.id !== product.id)
      .slice(0, 3);
    loadLiveCatalog([product, ...baseAlternatives])
      .then(([updated, ...updatedAlternatives]) => {
        if (updated) setLiveProduct(updated);
        if (updatedAlternatives.length) setLiveAlternatives(updatedAlternatives);
      })
      .catch(() => undefined);
  }, [product]);

  const displayedProduct = liveProduct;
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

  const productStructuredData = useMemo(() => {
    const schema: Record<string, unknown> = {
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
    };
    if (reviewSummary.count > 0 && reviewSummary.average > 0) {
      schema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: reviewSummary.average,
        reviewCount: reviewSummary.count,
      };
    }
    return schema;
  }, [displayedProduct, effectivePrice, reviewSummary]);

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
    <>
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
              {/* Back Button */}
              <ScrollReveal direction="left">
                <button
                  onClick={() => router.push('/products')}
                  className="back-button"
                >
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
                </button>
              </ScrollReveal>

              <div className="hero-grid">
                {/* Product Image */}
                <ScrollReveal direction="right">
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
                    {displayedProduct.hasDiscount && (
                      <div className="discount-badge-large">
                        <span>{discountPercentage}%</span>
                        <span>تخفیف</span>
                      </div>
                    )}
                  </div>
                </ScrollReveal>

                {/* Product Info */}
                <ScrollReveal direction="left">
                  <div className="product-info">
                    <div className="category-badge">{getCategoryLabel(displayedProduct.category)}</div>
                    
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
                                  {variant.monthlyPrice.toLocaleString('fa-IR')} تومان / ماه
                                </span>
                                {variant.savings > 0 && (
                                  <small className="plan-variant-saving">
                                    صرفه‌جویی {variant.savings.toLocaleString('fa-IR')} تومان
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
                      {displayedProduct.hasDiscount && displayedProduct.originalPrice && !activeVariant?.discountPercent && (
                        <span className="original-price">
                          {displayedProduct.originalPrice.toLocaleString('fa-IR')} تومان
                        </span>
                      )}
                      {activeVariant && activeVariant.savings > 0 && (
                        <span className="original-price">
                          {(displayedProduct.price * activeVariant.months).toLocaleString('fa-IR')} تومان
                        </span>
                      )}
                      <div className="current-price">
                        <span className="price-amount">
                          {effectivePrice.toLocaleString('fa-IR')}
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
                        onClick={() => setIsPurchaseModalOpen(true)}
                        className="purchase-button"
                      >
                        انتخاب و ثبت سفارش <span aria-hidden="true">↙</span>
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
                        rel="noopener"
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
                </ScrollReveal>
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
                <Link href="/about" className="order-policy-link">مشاهده شناسنامه کسب‌وکار ←</Link>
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
              <p>{deliveryMeta.vpnNote} <Link href="/policy#warranty" className="order-policy-link">قوانین کامل ←</Link></p>
            </article>
          </div>
        </section>

        {/* Features Section */}
        <section className="product-features">
          <div className="features-container">
            <ScrollReveal direction="up">
              <h2 className="features-title">ویژگی‌های اشتراک</h2>
            </ScrollReveal>

            <div className="features-grid">
              {displayedProduct.features.map((feature, index) => (
                <ScrollReveal key={index} direction="up" delay={index * 50}>
                  <div className="feature-item">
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
                </ScrollReveal>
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
            <ScrollReveal direction="up">
              <h2 className="how-title">نحوه خرید و دریافت در ۳ قدم</h2>
            </ScrollReveal>

            <div className="steps-grid compact-three-steps">
              <ScrollReveal direction="up" delay={0}>
                <div className="step-card">
                  <div className="step-number">1</div>
                  <h3 className="step-title">ثبت سفارش و دریافت کد پیگیری</h3>
                  <p className="step-description">
                    دکمه ثبت سفارش را بزنید تا کد پیگیری اختصاصی ساخته شود و سفارش در تلگرام یا بدون فیلترشکن ثبت گردد.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={100}>
                <div className="step-card">
                  <div className="step-number">2</div>
                  <h3 className="step-title">هماهنگی و فعال‌سازی اشتراک</h3>
                  <p className="step-description">
                    پس از تایید سفارش، اشتراک {displayedProduct.nameEn} با هماهنگی کامل فعال می‌شود.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={200}>
                <div className="step-card">
                  <div className="step-number">3</div>
                  <h3 className="step-title">ضمانت و پشتیبانی در طول دوره</h3>
                  <p className="step-description">
                    در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) پشتیبانی فلوکسو برای پاسخگویی و تمدید همراه شماست.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Verified Buyer Reviews */}
        <ProductReviews
          productSlug={displayedProduct.slug}
          productNameEn={displayedProduct.nameEn}
          onSummaryChange={handleReviewSummary}
        />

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
                <Link key={item.id} href={`/products/${item.slug}`} className="similar-card">
                  <div className="similar-card-top">
                    <div className="catalog-logo">
                      <img src={asset(item.brandLogoPath)} width="38" height="38" alt="" loading="lazy" />
                    </div>
                    <span dir="ltr" className="catalog-english">{item.nameEn}</span>
                  </div>
                  <h3>{item.name}</h3>
                  <div className="similar-price">
                    <strong>{item.price.toLocaleString('fa-IR')} تومان</strong>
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
          <strong>{effectivePrice.toLocaleString('fa-IR')} تومان</strong>
        </div>
        <button
          type="button"
          className="site-button product-sticky-btn"
          onClick={() => setIsPurchaseModalOpen(true)}
        >
          انتخاب و ثبت سفارش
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
          padding-top: 80px;
          min-height: 100vh;
        }

        /* Hero Section */
        .product-hero {
          padding: 4rem 0;
          background: linear-gradient(180deg, #fafafa 0%, transparent 100%);
        }

        .hero-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 1.5rem;
        }

        .back-button {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 10px 20px;
          background: #ffffff;
          border: 1px solid #e8e8ed;
          border-radius: 9999px;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
          cursor: pointer;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
          margin-bottom: 2rem;
        }

        .back-button:hover {
          background: white;
          color: #0071e3;
          border-color: #0071e3;
        }

        .hero-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 3rem;
          align-items: center;
        }

        .product-image-container {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .product-icon-large {
          width: 300px;
          height: 300px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: white;
          border-radius: 1.5rem;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
          padding: 3rem;
        }

        .brand-icon {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        .discount-badge-large {
          position: absolute;
          top: -10px;
          right: -10px;
          width: 80px;
          height: 80px;
          background: linear-gradient(135deg, #ef4444, #f97316);
          border-radius: 9999px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: white;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-weight: 700;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
          animation: pulse 2s ease-in-out infinite;
        }

        .discount-badge-large span:first-child {
          font-size: 1.5rem;
        }

        .discount-badge-large span:last-child {
          font-size: 0.75rem;
        }

        .product-info {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .category-badge {
          display: inline-block;
          padding: 6px 16px;
          background: #0071e320;
          color: #0071e3;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          font-weight: 600;
          border-radius: 9999px;
          width: fit-content;
        }

        .product-title {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 2.25rem;
          font-weight: 800;
          color: #1d1d1f;
          margin: 0;
          line-height: 1.1;
        }

        .product-description {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.125rem;
          color: #86868b;
          line-height: 1.6;
          margin: 0;
        }

        .pricing-section {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          padding: 1.5rem;
          background: #fafafa;
          border-radius: 1rem;
        }

        .original-price {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.125rem;
          color: #b0b0b5;
          text-decoration: line-through;
        }

        .current-price {
          display: flex;
          align-items: baseline;
          gap: 0.5rem;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
        }

        .price-amount {
          font-size: 2.25rem;
          font-weight: 700;
          color: #0071e3;
        }

        .price-currency,
        .price-period {
          font-size: 1rem;
          color: #86868b;
        }

        .purchase-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          width: 100%;
          padding: 18px 32px;
          background: #0071e3;
          color: white;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.125rem;
          font-weight: 700;
          border: none;
          border-radius: 1rem;
          cursor: pointer;
          transition: all 300ms cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
          min-height: 44px;
        }

        .purchase-button:hover {
          background: #006edb;
          transform: translateY(-4px);
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
        }

        .trust-indicators {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .trust-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
        }

        .trust-item svg {
          color: #0071e3;
        }

        /* Features Section */
        .product-features {
          padding: 4rem 0;
          background: white;
        }

        .features-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 1.5rem;
        }

        .features-title {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.875rem;
          font-weight: 700;
          color: #1d1d1f;
          text-align: center;
          margin: 0 0 2.5rem;
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 1rem;
        }

        .feature-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 1rem;
          background: #fafafa;
          border-radius: 1rem;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
        }

        .feature-item:hover {
          background: #0071e310;
        }

        .feature-icon {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #0071e3;
          color: white;
          border-radius: 9999px;
        }

        .feature-text {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1rem;
          color: #1d1d1f;
        }

        /* How It Works */
        .how-it-works {
          padding: 4rem 0;
          background: #fafafa;
        }

        .how-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 1.5rem;
        }

        .how-title {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.875rem;
          font-weight: 700;
          color: #1d1d1f;
          text-align: center;
          margin: 0 0 2.5rem;
        }

        .steps-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1.5rem;
        }

        .step-card {
          background: white;
          padding: 2rem;
          border-radius: 1.25rem;
          text-align: center;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          transition: all 300ms cubic-bezier(0.4, 0, 0.2, 1);
        }

        .step-card:hover {
          transform: translateY(-8px);
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
        }

        .step-number {
          width: 60px;
          height: 60px;
          margin: 0 auto 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #0071e3, #006edb);
          color: white;
          font-family: "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 1.5rem;
          font-weight: 700;
          border-radius: 9999px;
        }

        .step-title {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.125rem;
          font-weight: 700;
          color: #1d1d1f;
          margin: 0 0 0.5rem;
        }

        .step-description {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
          line-height: 1.6;
          margin: 0;
        }

        /* Mobile */
        @media (max-width: 768px) {
          .hero-grid {
            grid-template-columns: 1fr;
            gap: 2rem;
          }

          .product-icon-large {
            width: 200px;
            height: 200px;
          }

          .product-title {
            font-size: 1.5rem;
          }

          .price-amount {
            font-size: 1.875rem;
          }

          .features-grid,
          .steps-grid {
            grid-template-columns: 1fr;
          }
        }

        @keyframes pulse {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.05);
          }
        }
      `}</style>
    </>
  );
};

export const getStaticPaths: GetStaticPaths = async () => {
  const paths = products.map((product) => ({
    params: { slug: product.slug },
  }));

  return {
    paths,
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const product = getProductBySlug(params?.slug as string);

  if (!product) {
    return {
      notFound: true,
    };
  }

  return {
    props: {
      product,
    },
  };
};

/**
 * Get category label in Persian
 */
const getCategoryLabel = (category: Product['category']): string => {
  const labels: Record<Product['category'], string> = {
    ai: 'هوش مصنوعی',
    music: 'موسیقی',
    media: 'رسانه',
    devTools: 'توسعه نرم‌افزار',
    design: 'طراحی',
    productivity: 'بهره‌وری',
  };
  return labels[category] || category;
};

export default ProductDetailPage;
