import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import {
  BUSINESS_PROFILE,
  DELIVERY_TIME_LABEL,
  ENAMAD_VERIFY_URL,
  MAX_DELIVERY_SLA_LABEL,
  SUPPORT_URL,
} from '@/lib/constants';

export default function AboutPage() {
  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>درباره ما و هویت کسب‌وکار | فلوکسو</title>
        <meta
          name="description"
          content="معرفی رسمی فروشگاه اینترنتی فلوکسو (fluxo.ir)، حوزه فعالیت، شفافیت قیمت‌گذاری، نماد اعتماد الکترونیکی و اطلاعات تماس پشتیبانی."
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="policy-page about-page site-container">
        <header className="policy-hero">
          <span className="eyebrow">معرفی رسمی و شفافیت کسب‌وکار</span>
          <h1>درباره <span className="accent-text">فلوکسو</span></h1>
          <p>
            فلوکسو (<span dir="ltr">fluxo.ir</span>) یک فروشگاه اینترنتی تخصصی در حوزه عرضه و فعال‌سازی اشتراک‌های قانونی هوش مصنوعی و ابزارهای دیجیتال است که فرآیند انتخاب تا تحویل را ساده، شفاف و قابل‌اعتماد می‌کند.
          </p>
        </header>

        <section className="policy-card about-identity-card" aria-labelledby="identity-title">
          <span>۰۱</span>
          <h2 id="identity-title">شناسنامه و اطلاعات کسب‌وکار</h2>
          <div className="about-identity-grid">
            <div className="about-identity-item">
              <small>نام فروشگاه</small>
              <strong>{BUSINESS_PROFILE.brandNameFa} ({BUSINESS_PROFILE.brandNameEn})</strong>
            </div>
            <div className="about-identity-item">
              <small>دامنه رسمی</small>
              <strong dir="ltr">{BUSINESS_PROFILE.domain}</strong>
            </div>
            <div className="about-identity-item">
              <small>شناسه نماد اعتماد الکترونیکی</small>
              <strong>
                <a
                  href={ENAMAD_VERIFY_URL}
                  referrerPolicy="origin"
                  target="_blank"
                  rel="noopener"
                  className="order-policy-link"
                >
                  {BUSINESS_PROFILE.enamadId} (استعلام رسمی ↗)
                </a>
              </strong>
            </div>
            {BUSINESS_PROFILE.ownerName && (
              <div className="about-identity-item">
                <small>نام صاحب امتیاز / مسئول</small>
                <strong>{BUSINESS_PROFILE.ownerName}</strong>
              </div>
            )}
            {BUSINESS_PROFILE.phone && (
              <div className="about-identity-item">
                <small>شماره تماس پشتیبانی</small>
                <strong dir="ltr">
                  <a href={`tel:${BUSINESS_PROFILE.phone.replace(/\s+/g, '')}`} className="order-policy-link">
                    {BUSINESS_PROFILE.phone}
                  </a>
                </strong>
              </div>
            )}
            {BUSINESS_PROFILE.address && (
              <div className="about-identity-item">
                <small>نشانی محل فعالیت</small>
                <strong>{BUSINESS_PROFILE.address}</strong>
              </div>
            )}
            <div className="about-identity-item">
              <small>ایمیل رسمی پشتیبانی</small>
              <strong dir="ltr">
                <a href={`mailto:${BUSINESS_PROFILE.email}`} className="order-policy-link">
                  {BUSINESS_PROFILE.email}
                </a>
              </strong>
            </div>
            <div className="about-identity-item">
              <small>ساعات پاسخگویی</small>
              <strong>{BUSINESS_PROFILE.supportHours}</strong>
            </div>
            <div className="about-identity-item about-identity-wide">
              <small>حوزه فعالیت</small>
              <strong>{BUSINESS_PROFILE.activityScope}</strong>
            </div>
          </div>
        </section>

        <div className="policy-sections" style={{ marginTop: 24 }}>
          <article className="policy-card">
            <span>۰۲</span>
            <h2>تعهد ما به شفافیت پیش از خرید</h2>
            <ul>
              <li>تمام قیمت‌ها به تومان، نهایی و بدون هیچ‌گونه هزینه ارسال دیجیتال، مالیات یا کارمزد پنهان هستند.</li>
              <li>قبل از پرداخت هر سفارش، نوع فعال‌سازی (ایمیل شخصی یا اکانت آماده)، مدت اعتبار، زمان تحویل ({DELIVERY_TIME_LABEL} تا {MAX_DELIVERY_SLA_LABEL}) و پیش‌نیازهای فنی به‌صراحت نمایش داده می‌شود.</li>
              <li>برای هر سفارش کد پیگیری یکتا صادر می‌شود و رویه لغو و بازگشت وجه به‌طور کامل در صفحه قوانین در دسترس است.</li>
            </ul>
          </article>
        </div>

        <div className="policy-actions">
          <Link href="/policy" className="site-button">
            مطالعه قوانین خرید، تحویل و بازگشت وجه ←
          </Link>
          <Link href="/contact" className="text-link">
            تماس با پشتیبانی <span aria-hidden="true">←</span>
          </Link>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="text-link">
            گفت‌وگو در تلگرام <span aria-hidden="true">↗</span>
          </a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
