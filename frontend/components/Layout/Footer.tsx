import Link from 'next/link';
import {
  BUSINESS_PROFILE,
  ENAMAD_OFFICIAL_HTML,
  FOOTER_POPULAR_SLUGS,
  ROUTES,
} from '@/lib/constants';
import { products } from '@/data/products';

const popularFooterItems = FOOTER_POPULAR_SLUGS.map((slug) =>
  products.find((item) => item.slug === slug),
).filter((item): item is (typeof products)[number] => Boolean(item));

export function Footer() {
  return (
    <footer id="support" className="site-footer">
      <div className="site-container footer-grid footer-grid-4">
        <div className="footer-about">
          <Link href="/" className="site-wordmark">
            <span className="wordmark-symbol" aria-hidden="true">F<span>.</span></span>
            <span>{BUSINESS_PROFILE.brandNameFa}</span>
          </Link>
          <p>
            <span dir="ltr">{BUSINESS_PROFILE.brandNameEn}</span> انتخاب هوشمند اکانت <span dir="ltr">AI</span> را ساده، شفاف و مطمئن می‌کند؛ نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و با ضمانت فعال‌سازی انتخاب کنید.
          </p>
          <ul className="footer-meta-list">
            <li>تلفن: <a href={BUSINESS_PROFILE.phoneHref} dir="ltr">{BUSINESS_PROFILE.phone}</a></li>
            <li>ایمیل: <a href={BUSINESS_PROFILE.emailHref} dir="ltr">{BUSINESS_PROFILE.email}</a></li>
            <li>پاسخگویی: <strong>{BUSINESS_PROFILE.supportHours}</strong></li>
          </ul>
          <div className="footer-social">
            <a href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer">
              پشتیبانی در تلگرام <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <div>
          <h2 className="footer-heading">اکانت‌های پرفروش</h2>
          <ul className="footer-list">
            {popularFooterItems.map((item) => (
              <li key={item.id}>
                <Link href={`/products/${item.slug}`}>{item.nameEn}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="footer-heading">راهنما و قوانین</h2>
          <ul className="footer-list">
            <li><Link href={ROUTES.products}>کاتالوگ اکانت‌ها</Link></li>
            <li><Link href={ROUTES.trackOrder}>پیگیری سفارش</Link></li>
            <li><Link href={ROUTES.about}>درباره ما</Link></li>
            <li><Link href={ROUTES.contact}>تماس با ما</Link></li>
            <li><Link href={ROUTES.terms}>قوانین و مقررات</Link></li>
            <li><Link href={ROUTES.privacy}>حریم خصوصی</Link></li>
          </ul>
        </div>

        <div className="footer-support-column">
          <h2 className="footer-heading">نماد اعتماد الکترونیکی</h2>
          <div
            className="footer-enamad"
            dangerouslySetInnerHTML={{ __html: ENAMAD_OFFICIAL_HTML }}
          />
          <p className="footer-trust-caption">
            شناسه اینماد: <strong dir="ltr">{BUSINESS_PROFILE.enamadId}</strong>
          </p>
        </div>
      </div>

      <div className="site-container footer-bottom-line">
        <p>© {new Date().getFullYear()} {BUSINESS_PROFILE.brandNameFa} (<span dir="ltr">{BUSINESS_PROFILE.domain}</span>). تمامی حقوق محفوظ است.</p>
        <p>تمامی قیمت‌ها به تومان و بدون هزینه پنهان هستند</p>
      </div>
    </footer>
  );
}

export default Footer;
