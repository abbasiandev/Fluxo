import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BUSINESS_PROFILE,
  ENAMAD_OFFICIAL_HTML,
  FOOTER_POPULAR_ITEMS,
  ROUTES,
} from '@/lib/constants';

// Keep the official markup intact, but never let a hung third-party image freeze the browser spinner.
function TrustSeal() {
  const slot = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const element = slot.current;
    if (!element) return;
    let observer: IntersectionObserver | undefined;
    const watch = () => {
      if (!('IntersectionObserver' in window)) {
        setShow(true);
        return;
      }
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer?.disconnect();
        setShow(true);
      }, { rootMargin: '40px' });
      observer.observe(element);
    };
    if (document.readyState === 'complete') watch();
    else window.addEventListener('load', watch, { once: true });
    return () => {
      window.removeEventListener('load', watch);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!show || timedOut) return;
    const img = slot.current?.querySelector('img');
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) return;

    let timer: number | undefined;
    const onLoad = () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
    const onError = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      setTimedOut(true);
    };

    img.addEventListener('load', onLoad, { once: true });
    img.addEventListener('error', onError, { once: true });

    timer = window.setTimeout(() => {
      if (!img.complete || img.naturalWidth === 0) {
        img.src = '';
        img.removeAttribute('src');
        setTimedOut(true);
      }
    }, 7000);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
    };
  }, [show, timedOut]);

  return (
    <div ref={slot} className="footer-enamad">
      {show && !timedOut && <div dangerouslySetInnerHTML={{ __html: ENAMAD_OFFICIAL_HTML }} />}
      {show && timedOut && (
        <a
          href={BUSINESS_PROFILE.enamadVerifyUrl}
          referrerPolicy="origin"
          target="_blank"
          className="footer-enamad-fallback"
        >
          مشاهده شناسنامه رسمی اینماد ↗
        </a>
      )}
    </div>
  );
}

export function Footer() {
  return (
    <footer id="support" className="site-footer">
      <div className="site-container footer-grid footer-grid-4">
        <div className="footer-about">
          <Link href="/" prefetch={false} className="site-wordmark">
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
            {FOOTER_POPULAR_ITEMS.map((item) => (
              <li key={item.slug}>
                <Link href={`/products/${item.slug}`} prefetch={false}>{item.nameEn}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="footer-heading">راهنما و قوانین</h2>
          <ul className="footer-list">
            <li><Link href={ROUTES.products} prefetch={false}>کاتالوگ اکانت‌ها</Link></li>
            <li><Link href={ROUTES.trackOrder} prefetch={false}>پیگیری سفارش</Link></li>
            <li><Link href={ROUTES.about} prefetch={false}>درباره ما</Link></li>
            <li><Link href={ROUTES.contact} prefetch={false}>تماس با ما</Link></li>
            <li><Link href={ROUTES.terms} prefetch={false}>قوانین و مقررات</Link></li>
            <li><Link href={ROUTES.privacy} prefetch={false}>حریم خصوصی</Link></li>
          </ul>
        </div>

        <div className="footer-support-column">
          <h2 className="footer-heading">نماد اعتماد الکترونیکی</h2>
          <TrustSeal />
          <p className="footer-trust-caption">
            <a href={BUSINESS_PROFILE.enamadVerifyUrl} referrerPolicy="origin" target="_blank" rel="noopener">
              شناسه اینماد: <strong dir="ltr">{BUSINESS_PROFILE.enamadId}</strong>
            </a>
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
