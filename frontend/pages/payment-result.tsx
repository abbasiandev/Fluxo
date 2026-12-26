import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { NavigationBar, Footer } from '@/components/Layout';
import { SUPPORT_HOURS_LABEL, SUPPORT_URL } from '@/lib/constants';

export default function PaymentResultPage() {
  const router = useRouter();
  const status = typeof router.query.status === 'string' ? router.query.status : '';
  const code = typeof router.query.code === 'string' ? router.query.code : '';
  const ref = typeof router.query.ref === 'string' ? router.query.ref : '';
  const reason = typeof router.query.reason === 'string' ? router.query.reason : '';
  const [copied, setCopied] = useState(false);

  const isSuccess = status === 'success';
  const telegramUrl = `${SUPPORT_URL}?text=${encodeURIComponent(
    isSuccess
      ? `سلام، پرداخت من با کد پیگیری ${code} و شماره مرجع ${ref} انجام شد.`
      : `سلام، درباره پرداخت سفارش${code ? ` با کد پیگیری ${code}` : ''} سوال دارم.`,
  )}`;

  const handleCopy = () => {
    if (!code) return;
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };

  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{isSuccess ? 'پرداخت موفق' : 'نتیجه پرداخت'} | فلوکسو</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <NavigationBar />

      <main id="main-content" tabIndex={-1} className="payment-result-page site-container">
        <section className={`payment-result-card ${isSuccess ? 'is-success' : 'is-failed'}`}>
          <div className="payment-result-icon" aria-hidden="true">
            {isSuccess ? '✓' : '!'}
          </div>
          <h1>{isSuccess ? 'پرداخت با موفقیت انجام شد!' : 'پرداخت تکمیل نشد'}</h1>
          <p>
            {isSuccess
              ? `سفارش شما ثبت و در صف فعال‌سازی قرار گرفت. تیم پشتیبانی در ساعات پاسخگویی (${SUPPORT_HOURS_LABEL}) برای هماهنگی و تحویل با شما ارتباط می‌گیرد.`
              : reason === 'cancelled'
                ? 'فرآیند پرداخت توسط شما لغو شد و مبلغی از حسابتان کسر نشده است.'
                : 'اگر مبلغی از حسابتان کسر شده، معمولاً ظرف ۷۲ ساعت توسط بانک برگشت می‌خورد. در صورت نیاز با کد پیگیری زیر به پشتیبانی پیام دهید.'}
          </p>

          {(code || ref) && (
            <div className="payment-result-details">
              {code && (
                <div>
                  <span>کد پیگیری سفارش</span>
                  <div className="payment-code-row">
                    <strong dir="ltr">{code}</strong>
                    <button type="button" className="order-copy-btn" onClick={handleCopy}>
                      {copied ? 'کپی شد ✓' : 'کپی'}
                    </button>
                  </div>
                </div>
              )}
              {ref && (
                <div>
                  <span>شماره مرجع بانکی</span>
                  <strong dir="ltr">{ref}</strong>
                </div>
              )}
            </div>
          )}

          <div className="payment-result-actions">
            {isSuccess ? (
              <>
                <Link href="/account#track" prefetch={false} className="site-button">پیگیری وضعیت سفارش ←</Link>
                <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="compare-clear-btn">
                  ارسال کد در تلگرام ↗
                </a>
              </>
            ) : (
              <>
                <Link href="/products" prefetch={false} className="site-button">بازگشت به کاتالوگ اکانت‌ها ←</Link>
                <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="compare-clear-btn">
                  ارتباط با پشتیبانی تلگرام ↗
                </a>
              </>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
