import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { BUSINESS_PROFILE, ROUTES } from '@/lib/constants';

export default function Custom404() {
  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{`صفحه پیدا نشد (۴۰۴) | ${BUSINESS_PROFILE.brandNameFa}`}</title>
        <meta name="robots" content="noindex, follow" />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="route-redirect site-container">
        <span className="eyebrow">خطای ۴۰۴ · مسیر نامعتبر</span>
        <h1>
          این صفحه پیدا نشد.
          <br />
          <span className="accent-text">از کاتالوگ ادامه دهید.</span>
        </h1>
        <p>ممکن است آدرس تغییر کرده باشد یا صفحه موردنظر حذف شده باشد.</p>
        <div className="auth-footer-actions">
          <Link className="site-button" href={ROUTES.products} prefetch={false}>
            مشاهده کاتالوگ اکانت‌ها <span aria-hidden="true">←</span>
          </Link>
          <Link className="compare-clear-btn" href="/" prefetch={false}>
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
