import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { SUPPORT_HOURS_LABEL, SUPPORT_URL } from '@/lib/constants';

export function FloatingSupport() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const close = () => setOpen(false);
    router.events.on('routeChangeStart', close);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      router.events.off('routeChangeStart', close);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [router.events]);

  const isProductDetail = router.pathname === '/products/[slug]';

  return (
    <div className={`floating-support ${isProductDetail ? 'hide-on-mobile' : ''}`} dir="rtl">
      {open && (
        <div className="floating-support-popover" role="dialog" aria-label="گزینه‌های پشتیبانی سریع">
          <div className="floating-support-head">
            <strong>مشاوره و پشتیبانی فلوکسو</strong>
            <span>پاسخگویی: {SUPPORT_HOURS_LABEL}</span>
          </div>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="floating-support-link is-primary">
            گفت‌وگو در تلگرام <span aria-hidden="true">↗</span>
          </a>
          <Link href="/account#track" prefetch={false} className="floating-support-link" onClick={() => setOpen(false)}>
            پیگیری سفارش با کد <span aria-hidden="true">←</span>
          </Link>
          <Link href="/contact" prefetch={false} className="floating-support-link" onClick={() => setOpen(false)}>
            ثبت درخواست مشاوره و تماس <span aria-hidden="true">←</span>
          </Link>
        </div>
      )}
      <button
        type="button"
        className="floating-support-toggle"
        aria-expanded={open}
        aria-label={open ? 'بستن پنجره پشتیبانی' : 'باز کردن پشتیبانی و مشاوره سریع'}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M6 18L18 6" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
          </svg>
        )}
        <span>پشتیبانی و مشاوره</span>
      </button>
    </div>
  );
}

export default FloatingSupport;
