import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { GetStaticProps, GetStaticPaths } from 'next';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { NavigationBar, Footer } from '@/components/Layout';
import { PurchaseModal } from '@/components/Purchase/PurchaseModal';
import { ScrollReveal } from '@/components/Animations/ScrollReveal';
import { products, Product, getProductBySlug } from '@/data/products';
import { asset } from '@/lib/assets';
import { SUPPORT_URL } from '@/lib/constants';
import { designSystem } from '@/styles/apple-design-system';
import { loadLiveCatalog } from '@/lib/live-prices';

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
  const [liveProduct, setLiveProduct] = useState(product);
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
  const quickConsultUrl = useMemo(
    () =>
      `${SUPPORT_URL}?text=${encodeURIComponent(
        `سلام، قبل از خرید اشتراک «${displayedProduct.name}» (${displayedProduct.nameEn}) یک سوال دارم.`,
      )}`,
    [displayedProduct.name, displayedProduct.nameEn],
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
         <meta property="og:title" content={`${displayedProduct.name} - فلوکسو`} />
        <meta property="og:description" content={displayedProduct.description} />
        <meta property="og:image" content={asset(displayedProduct.brandLogoPath)} />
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

                    {/* Pricing */}
                    <div className="pricing-section">
                      {displayedProduct.hasDiscount && displayedProduct.originalPrice && (
                        <span className="original-price">
                          {displayedProduct.originalPrice.toLocaleString('fa-IR')} تومان
                        </span>
                      )}
                      <div className="current-price">
                        <span className="price-amount">
                           {displayedProduct.price.toLocaleString('fa-IR')}
                        </span>
                        <span className="price-currency">تومان</span>
                         <span className="price-period">/ {displayedProduct.duration}</span>
                      </div>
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
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M10 2L13 8L19 9L14.5 13.5L15.5 19L10 16L4.5 19L5.5 13.5L1 9L7 8L10 2Z"
                            fill="currentColor"
                          />
                        </svg>
                         <span>جزئیات شفاف</span>
                      </div>
                      <div className="trust-item">
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M10 2C6 2 3 5 3 9C3 14 10 18 10 18C10 18 17 14 17 9C17 5 14 2 10 2Z"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            fill="none"
                          />
                          <circle cx="10" cy="9" r="2" fill="currentColor" />
                        </svg>
                         <span>مدت مشخص</span>
                      </div>
                      <div className="trust-item">
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M10 18C14.4183 18 18 14.4183 18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18Z"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          />
                          <path d="M7 10L9 12L13 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                         <span>پشتیبانی تلگرام</span>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              </div>
            </div>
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
              <h2 className="how-title">نحوه خرید و دریافت</h2>
            </ScrollReveal>

            <div className="steps-grid">
              <ScrollReveal direction="up" delay={0}>
                <div className="step-card">
                  <div className="step-number">1</div>
                  <h3 className="step-title">بررسی مشخصات</h3>
                  <p className="step-description">
                    قابلیت‌ها، مدت و نوع فعال‌سازی {displayedProduct.nameEn} را بررسی کنید
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={100}>
                <div className="step-card">
                  <div className="step-number">2</div>
                  <h3 className="step-title">ثبت سفارش در تلگرام</h3>
                  <p className="step-description">
                    پیام آماده سفارش شامل نام اکانت و قیمت شفاف را ارسال کنید
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={200}>
                <div className="step-card">
                  <div className="step-number">3</div>
                  <h3 className="step-title">فعال‌سازی سریع</h3>
                  <p className="step-description">
                    سفارش معمولاً بین ۱۵ تا ۶۰ دقیقه در ساعات پاسخگویی فعال می‌شود
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal direction="up" delay={300}>
                <div className="step-card">
                  <div className="step-number">4</div>
                  <h3 className="step-title">ضمانت و پشتیبانی</h3>
                  <p className="step-description">
                    در تمام طول دوره اشتراک پشتیبانی فلوکسو همراه شماست
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Product FAQ */}
        <section className="product-faq-section site-container" aria-labelledby="product-faq-title">
          <h2 id="product-faq-title" className="specs-section-title">سوالات متداول درباره {displayedProduct.nameEn}</h2>
          <div className="faq-list">
            <details className="faq-item">
              <summary>فعال‌سازی این اشتراک چطور انجام می‌شود؟</summary>
              <p>نوع فعال‌سازی مطابق مشخصات بالا انجام می‌شود و در صورت نیاز به ایمیل شخصی، قبل از شروع فرآیند با شما هماهنگ می‌گردد.</p>
            </details>
            <details className="faq-item">
              <summary>مدت تحویل سفارش چقدر است؟</summary>
              <p>پس از تایید سفارش در تلگرام، فعال‌سازی در سریع‌ترین زمان (معمولاً ۱۵ تا ۶۰ دقیقه در ساعات پاسخگویی) انجام می‌شود.</p>
            </details>
            <details className="faq-item">
              <summary>اگر در طول دوره مشکلی پیش بیاید چه می‌شود؟</summary>
              <p>تمامی اشتراک‌ها دارای ضمانت فعال‌سازی و پشتیبانی در طول دوره هستند. جزئیات کامل در صفحه قوانین و ضمانت قرار دارد.</p>
            </details>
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

      {/* Purchase Modal */}
      {isPurchaseModalOpen && (
        <PurchaseModal
          product={displayedProduct}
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
          padding: ${designSystem.spacing.scale['16']} 0;
          background: linear-gradient(
            180deg,
            ${designSystem.colors.neutral[50]} 0%,
            transparent 100%
          );
        }

        .hero-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 ${designSystem.spacing.scale['6']};
        }

        .back-button {
          display: inline-flex;
          align-items: center;
          gap: ${designSystem.spacing.scale['2']};
          padding: 10px 20px;
          background: ${designSystem.colors.surface.light};
          border: 1px solid ${designSystem.colors.neutral[200]};
          border-radius: ${designSystem.borderRadius.full};
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.sm};
          color: ${designSystem.colors.text.secondary};
          cursor: pointer;
          transition: all ${designSystem.animation.duration.fast} ${designSystem.animation.easing.default};
          margin-bottom: ${designSystem.spacing.scale['8']};
        }

        .back-button:hover {
          background: white;
          color: ${designSystem.colors.primary.DEFAULT};
          border-color: ${designSystem.colors.primary.DEFAULT};
        }

        .hero-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: ${designSystem.spacing.scale['12']};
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
          border-radius: ${designSystem.borderRadius['3xl']};
          box-shadow: ${designSystem.shadows.xl};
          padding: ${designSystem.spacing.scale['12']};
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
          border-radius: ${designSystem.borderRadius.full};
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: white;
          font-family: ${designSystem.typography.fontFamily.persian};
          font-weight: ${designSystem.typography.fontWeight.bold};
          box-shadow: ${designSystem.shadows.lg};
          animation: pulse 2s ease-in-out infinite;
        }

        .discount-badge-large span:first-child {
          font-size: ${designSystem.typography.fontSize['2xl']};
        }

        .discount-badge-large span:last-child {
          font-size: ${designSystem.typography.fontSize.xs};
        }

        .product-info {
          display: flex;
          flex-direction: column;
          gap: ${designSystem.spacing.scale['6']};
        }

        .category-badge {
          display: inline-block;
          padding: 6px 16px;
          background: ${designSystem.colors.primary.DEFAULT}20;
          color: ${designSystem.colors.primary.DEFAULT};
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.sm};
          font-weight: ${designSystem.typography.fontWeight.semibold};
          border-radius: ${designSystem.borderRadius.full};
          width: fit-content;
        }

        .product-title {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize['4xl']};
          font-weight: ${designSystem.typography.fontWeight.heavy};
          color: ${designSystem.colors.text.primary};
          margin: 0;
          line-height: ${designSystem.typography.lineHeight.tight};
        }

        .product-description {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.lg};
          color: ${designSystem.colors.text.secondary};
          line-height: ${designSystem.typography.lineHeight.relaxed};
          margin: 0;
        }

        .pricing-section {
          display: flex;
          flex-direction: column;
          gap: ${designSystem.spacing.scale['2']};
          padding: ${designSystem.spacing.scale['6']};
          background: ${designSystem.colors.neutral[50]};
          border-radius: ${designSystem.borderRadius.xl};
        }

        .original-price {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.lg};
          color: ${designSystem.colors.text.tertiary};
          text-decoration: line-through;
        }

        .current-price {
          display: flex;
          align-items: baseline;
          gap: ${designSystem.spacing.scale['2']};
          font-family: ${designSystem.typography.fontFamily.persian};
        }

        .price-amount {
          font-size: ${designSystem.typography.fontSize['4xl']};
          font-weight: ${designSystem.typography.fontWeight.bold};
          color: ${designSystem.colors.primary.DEFAULT};
        }

        .price-currency,
        .price-period {
          font-size: ${designSystem.typography.fontSize.base};
          color: ${designSystem.colors.text.secondary};
        }

        .purchase-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: ${designSystem.spacing.scale['3']};
          width: 100%;
          padding: 18px 32px;
          background: ${designSystem.colors.primary.DEFAULT};
          color: white;
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.lg};
          font-weight: ${designSystem.typography.fontWeight.bold};
          border: none;
          border-radius: ${designSystem.borderRadius.xl};
          cursor: pointer;
          transition: all ${designSystem.animation.duration.normal} ${designSystem.animation.easing.default};
          box-shadow: ${designSystem.shadows.lg};
          min-height: ${designSystem.accessibility.touchTarget.mobile};
        }

        .purchase-button:hover {
          background: ${designSystem.colors.primary.active};
          transform: translateY(-4px);
          box-shadow: ${designSystem.shadows.xl};
        }

        .trust-indicators {
          display: flex;
          gap: ${designSystem.spacing.scale['4']};
          flex-wrap: wrap;
        }

        .trust-item {
          display: flex;
          align-items: center;
          gap: ${designSystem.spacing.scale['2']};
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.sm};
          color: ${designSystem.colors.text.secondary};
        }

        .trust-item svg {
          color: ${designSystem.colors.primary.DEFAULT};
        }

        /* Features Section */
        .product-features {
          padding: ${designSystem.spacing.scale['16']} 0;
          background: white;
        }

        .features-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 ${designSystem.spacing.scale['6']};
        }

        .features-title {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize['3xl']};
          font-weight: ${designSystem.typography.fontWeight.bold};
          color: ${designSystem.colors.text.primary};
          text-align: center;
          margin: 0 0 ${designSystem.spacing.scale['10']};
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: ${designSystem.spacing.scale['4']};
        }

        .feature-item {
          display: flex;
          align-items: center;
          gap: ${designSystem.spacing.scale['3']};
          padding: ${designSystem.spacing.scale['4']};
          background: ${designSystem.colors.neutral[50]};
          border-radius: ${designSystem.borderRadius.xl};
          transition: all ${designSystem.animation.duration.fast} ${designSystem.animation.easing.default};
        }

        .feature-item:hover {
          background: ${designSystem.colors.primary.DEFAULT}10;
        }

        .feature-icon {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: ${designSystem.colors.primary.DEFAULT};
          color: white;
          border-radius: ${designSystem.borderRadius.full};
        }

        .feature-text {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.base};
          color: ${designSystem.colors.text.primary};
        }

        /* How It Works */
        .how-it-works {
          padding: ${designSystem.spacing.scale['16']} 0;
          background: ${designSystem.colors.neutral[50]};
        }

        .how-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 ${designSystem.spacing.scale['6']};
        }

        .how-title {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize['3xl']};
          font-weight: ${designSystem.typography.fontWeight.bold};
          color: ${designSystem.colors.text.primary};
          text-align: center;
          margin: 0 0 ${designSystem.spacing.scale['10']};
        }

        .steps-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: ${designSystem.spacing.scale['6']};
        }

        .step-card {
          background: white;
          padding: ${designSystem.spacing.scale['8']};
          border-radius: ${designSystem.borderRadius['2xl']};
          text-align: center;
          box-shadow: ${designSystem.shadows.md};
          transition: all ${designSystem.animation.duration.normal} ${designSystem.animation.easing.default};
        }

        .step-card:hover {
          transform: translateY(-8px);
          box-shadow: ${designSystem.shadows.xl};
        }

        .step-number {
          width: 60px;
          height: 60px;
          margin: 0 auto ${designSystem.spacing.scale['4']};
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, ${designSystem.colors.primary.DEFAULT}, ${designSystem.colors.primary.active});
          color: white;
          font-family: ${designSystem.typography.fontFamily.text};
          font-size: ${designSystem.typography.fontSize['2xl']};
          font-weight: ${designSystem.typography.fontWeight.bold};
          border-radius: ${designSystem.borderRadius.full};
        }

        .step-title {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.lg};
          font-weight: ${designSystem.typography.fontWeight.bold};
          color: ${designSystem.colors.text.primary};
          margin: 0 0 ${designSystem.spacing.scale['2']};
        }

        .step-description {
          font-family: ${designSystem.typography.fontFamily.persian};
          font-size: ${designSystem.typography.fontSize.sm};
          color: ${designSystem.colors.text.secondary};
          line-height: ${designSystem.typography.lineHeight.relaxed};
          margin: 0;
        }

        /* Mobile */
        @media (max-width: 768px) {
          .hero-grid {
            grid-template-columns: 1fr;
            gap: ${designSystem.spacing.scale['8']};
          }

          .product-icon-large {
            width: 200px;
            height: 200px;
          }

          .product-title {
            font-size: ${designSystem.typography.fontSize['2xl']};
          }

          .price-amount {
            font-size: ${designSystem.typography.fontSize['3xl']};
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
