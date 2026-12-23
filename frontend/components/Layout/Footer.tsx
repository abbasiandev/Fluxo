import { useEffect, useRef } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import {
  ENAMAD_CODE,
  ENAMAD_LOGO_URL,
  ENAMAD_VERIFY_URL,
  FOOTER_POPULAR_SLUGS,
  SUPPORT_EMAIL,
  SUPPORT_HOURS_LABEL,
  SUPPORT_URL,
} from '@/lib/constants';
import { products } from '@/data/products';
import { asset } from '@/lib/assets';

const popularFooterItems = FOOTER_POPULAR_SLUGS.map((slug) =>
  products.find((item) => item.slug === slug),
).filter((item): item is (typeof products)[number] => Boolean(item));

export function Footer() {
  const enamadImgRef = useRef<HTMLImageElement>(null);

  /* Set the non-standard `code` attribute that enamad's script looks for */
  useEffect(() => {
    enamadImgRef.current?.setAttribute('code', ENAMAD_CODE);
  }, []);

  const openEnamadPopup = (e: React.MouseEvent) => {
    e.preventDefault();
    window.open(
      ENAMAD_VERIFY_URL,
      'enamad_popup',
      'width=450,height=630,scrollbars=no,resizable=no,toolbar=no,menubar=no,location=no,status=no',
    );
  };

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
            <li>پاسخگویی: <strong>{SUPPORT_HOURS_LABEL}</strong></li>
            <li>ایمیل رسمی: <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">{SUPPORT_EMAIL}</a></li>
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
            <li><Link href="/blog">راهنمای انتخاب</Link></li>
            <li><Link href="/account#track">پیگیری سفارش</Link></li>
            <li><Link href="/contact">پشتیبانی و مشاوره</Link></li>
            <li><Link href="/policy#about">درباره فلوکسو</Link></li>
            <li><Link href="/policy#warranty">شرایط ضمانت و بازگشت وجه</Link></li>
            <li><Link href="/policy#complaints">ثبت شکایات و حل اختلاف</Link></li>
            <li><Link href="/policy#privacy">حریم خصوصی</Link></li>
          </ul>
        </div>

        <div className="footer-support-column">
          <h2 className="footer-heading">نماد اعتماد</h2>
          <div className="footer-enamad">
            <a
              href={ENAMAD_VERIFY_URL}
              onClick={openEnamadPopup}
              referrerPolicy="origin"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="نماد اعتماد الکترونیکی فلوکسو"
            >
              <img
                ref={enamadImgRef}
                referrerPolicy="origin"
                src={ENAMAD_LOGO_URL}
                alt="نماد اعتماد الکترونیکی"
                width={180}
                height={110}
                loading="lazy"
                style={{ cursor: 'pointer' }}
                onError={(event) => {
                  const image = event.currentTarget;
                  if (image.dataset.fallback === 'true') return;
                  image.dataset.fallback = 'true';
                  image.src = asset('/enamad-fallback.svg?v=2');
                }}
              />
            </a>
          </div>
          <p className="footer-trust-caption">تمامی اشتراک‌ها با شفافیت کامل نرخ ارز و ضمانت بازگشت وجه تا فعال‌سازی ارائه می‌شوند.</p>
        </div>
      </div>

      <div className="site-container footer-bottom-line">
        <p>© {new Date().getFullYear()} فلوکسو. تمامی حقوق محفوظ است.</p>
        <p>جریان انتخاب ابزارهای هوش مصنوعی</p>
      </div>

      <Script
        src="https://trustseal.enamad.ir/Content/partner-widget.js"
        strategy="lazyOnload"
      />
    </footer>
  );
}

export default Footer;
