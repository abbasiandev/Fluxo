import Link from 'next/link';
import {
  BUSINESS_PROFILE,
  ENAMAD_CODE,
  ENAMAD_LOGO_URL,
  ENAMAD_VERIFY_URL,
  FOOTER_POPULAR_SLUGS,
  SUPPORT_EMAIL,
  SUPPORT_HOURS_LABEL,
  SUPPORT_URL,
} from '@/lib/constants';
import { products } from '@/data/products';

const popularFooterItems = FOOTER_POPULAR_SLUGS.map((slug) =>
  products.find((item) => item.slug === slug),
).filter((item): item is (typeof products)[number] => Boolean(item));

// Official verbatim Enamad trustseal snippet preserving both `id` and `code`
// attributes and `referrerpolicy="origin"` directly in SSR static HTML.
const ENAMAD_OFFICIAL_HTML = `<a referrerpolicy="origin" target="_blank" rel="noopener" href="${ENAMAD_VERIFY_URL.replaceAll('&', '&amp;')}" aria-label="نماد اعتماد الکترونیکی فلوکسو"><img referrerpolicy="origin" src="${ENAMAD_LOGO_URL.replaceAll('&', '&amp;')}" alt="نماد اعتماد الکترونیکی" style="cursor:pointer" id="${ENAMAD_CODE}" code="${ENAMAD_CODE}" width="125" height="136"></a>`;

export function Footer() {
  return (
    <footer id="support" className="site-footer">
      <div className="site-container footer-grid footer-grid-4">
        <div className="footer-about">
          <Link href="/" className="site-wordmark">
            <span className="wordmark-symbol" aria-hidden="true">F<span>.</span></span>
            <span>فلوکسو</span>
          </Link>
          <p>
            <span dir="ltr">Fluxo</span> انتخاب هوشمند اکانت <span dir="ltr">AI</span> را ساده، شفاف و مطمئن می‌کند؛ نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و با ضمانت فعال‌سازی انتخاب کنید.
          </p>
          <ul className="footer-meta-list">
            <li>تلفن: <a href={`tel:${BUSINESS_PROFILE.phone.replace(/\s+/g, '')}`} dir="ltr">{BUSINESS_PROFILE.phone}</a></li>
            <li>ایمیل: <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">{SUPPORT_EMAIL}</a></li>
            <li>پاسخگویی: <strong>{SUPPORT_HOURS_LABEL}</strong></li>
          </ul>
          <div className="footer-social">
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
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
            <li><Link href="/products">کاتالوگ اکانت‌ها</Link></li>
            <li><Link href="/account#track">پیگیری سفارش</Link></li>
            <li><Link href="/about">درباره ما</Link></li>
            <li><Link href="/contact">تماس با ما</Link></li>
            <li><Link href="/policy">قوانین خرید و بازگشت وجه</Link></li>
            <li><Link href="/policy#privacy">حریم خصوصی</Link></li>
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
        <p>© {new Date().getFullYear()} فلوکسو (<span dir="ltr">fluxo.ir</span>). تمامی حقوق محفوظ است.</p>
        <p>تمامی قیمت‌ها به تومان و بدون هزینه پنهان هستند</p>
      </div>
    </footer>
  );
}

export default Footer;
