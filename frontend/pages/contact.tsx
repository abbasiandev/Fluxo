import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { NavigationBar, Footer } from '@/components/Layout';
import { createInquiry } from '@/lib/api';
import { BUSINESS_PROFILE, ROUTES } from '@/lib/constants';
import { TelegramIcon } from '@/components/Icons';

export default function ContactPage() {
  const router = useRouter();
  const [intent, setIntent] = useState<'consult' | 'request_tool'>('consult');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [trackingCode, setTrackingCode] = useState<string | null>(null);

  useEffect(() => {
    if (router.query.intent === 'request') {
      setIntent('request_tool');
    }
  }, [router.query.intent]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const cleanMsg = message.trim();
    const cleanContact = contact.trim();
    if (!cleanMsg) {
      setError(intent === 'request_tool' ? 'لطفاً نام ابزار موردنظرتان را بنویسید.' : 'لطفاً سوال یا کاربردتان را بنویسید.');
      return;
    }
    if (!cleanContact) {
      setError('لطفاً شماره موبایل یا آیدی تلگرام خود را وارد کنید.');
      return;
    }
    setBusy(true);
    try {
      const record = await createInquiry({
        kind: intent,
        product_name: intent === 'request_tool' ? cleanMsg : undefined,
        customer_phone: cleanContact,
        note: cleanMsg,
      });
      setTrackingCode(record.tracking_code);
      setMessage('');
      setContact('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت درخواست ناموفق بود. می‌توانید مستقیماً در تلگرام پیام دهید.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{`تماس با ما و پشتیبانی | ${BUSINESS_PROFILE.brandNameFa}`}</title>
        <meta
          name="description"
          content={`گفت‌وگو با پشتیبانی رسمی ${BUSINESS_PROFILE.brandNameFa} در تلگرام، تماس تلفنی، ایمیل رسمی ${BUSINESS_PROFILE.email} یا ثبت درخواست مشاوره و سفارش ابزار ناموجود.`}
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="support-page site-container">
        <section className="support-hero" aria-labelledby="support-title">
          <span className="eyebrow">پشتیبانی رسمی {BUSINESS_PROFILE.brandNameFa} · {BUSINESS_PROFILE.supportHours}</span>
          <h1 id="support-title">پشتیبانی و تماس با <span className="accent-text">{BUSINESS_PROFILE.brandNameFa}</span></h1>
          <p>سوالی درباره انتخاب اکانت، ثبت سفارش یا تمدید اشتراک دارید؟ تیم پشتیبانی ما در ساعات {BUSINESS_PROFILE.supportHours} پاسخ‌گوی شماست.</p>
        </section>

        <section className="support-card" aria-labelledby="support-card-title">
          <div className="support-card-icon"><TelegramIcon color="currentColor" size={34} /></div>
          <div>
            <span className="eyebrow">سریع‌ترین کانال ارتباطی</span>
            <h2 id="support-card-title">گفت‌وگو در تلگرام یا ثبت تیکت پشتیبانی</h2>
            <p>پاسخگویی {BUSINESS_PROFILE.supportHours} · پشتیبانی مستقیم در تلگرام (<a href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer" className="support-email-link" dir="ltr">@{BUSINESS_PROFILE.telegramUsername}</a>) یا ثبت تیکت با پیگیری در حساب کاربری.</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <a className="site-button" href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer">باز کردن تلگرام <span aria-hidden="true">↗</span></a>
            <Link className="compare-clear-btn" href="/account#tickets" prefetch={false}>ثبت و پیگیری تیکت پشتیبانی</Link>
          </div>
        </section>

        <section className="policy-card contact-identity-card" aria-labelledby="contact-identity-title">
          <span className="eyebrow">مشخصات رسمی فروشنده</span>
          <h2 id="contact-identity-title">اطلاعات تماس و هویت {BUSINESS_PROFILE.brandNameFa}</h2>
          <div className="about-identity-grid">
            <div className="about-identity-item">
              <small>نام کسب‌وکار و دامنه</small>
              <strong>{BUSINESS_PROFILE.brandNameFa} (<span dir="ltr">{BUSINESS_PROFILE.domain}</span>)</strong>
            </div>
            <div className="about-identity-item">
              <small>نماد اعتماد الکترونیکی</small>
              <strong>
                <a href={BUSINESS_PROFILE.enamadVerifyUrl} referrerPolicy="origin" target="_blank" className="order-policy-link">
                  شناسه {BUSINESS_PROFILE.enamadId} · معتبر تا {BUSINESS_PROFILE.enamadValidUntil} ↗
                </a>
              </strong>
            </div>
            <div className="about-identity-item">
              <small>تلفن پشتیبانی</small>
              <strong dir="ltr">
                <a href={BUSINESS_PROFILE.phoneHref} className="order-policy-link">{BUSINESS_PROFILE.phone}</a>
              </strong>
            </div>
            <div className="about-identity-item">
              <small>پست الکترونیکی رسمی</small>
              <strong dir="ltr">
                <a href={BUSINESS_PROFILE.emailHref} className="order-policy-link">{BUSINESS_PROFILE.email}</a>
              </strong>
            </div>
            <div className="about-identity-item">
              <small>پشتیبانی رسمی تلگرام</small>
              <strong dir="ltr">
                <a href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer" className="order-policy-link">@{BUSINESS_PROFILE.telegramUsername} ↗</a>
              </strong>
            </div>
            <div className="about-identity-item">
              <small>ساعات پاسخگویی</small>
              <strong>{BUSINESS_PROFILE.supportHours}</strong>
            </div>
          </div>
        </section>

        <section id="contact-form" className="support-form-card" aria-labelledby="support-form-title">
          <div className="support-form-head">
            <span className="eyebrow">فرم مشاوره و ثبت پیام</span>
            <h2 id="support-form-title">ثبت پیام برای تماس یا پیامک</h2>
            <p>پیام و شماره تماس خود را ثبت کنید تا در ساعات پاسخگویی ({BUSINESS_PROFILE.supportHours}) با شما تماس بگیریم یا پیامک بدهیم.</p>
          </div>

          <div className="support-intent-tabs" role="group" aria-label="نوع درخواست">
            <button
              type="button"
              aria-pressed={intent === 'consult'}
              onClick={() => setIntent('consult')}
            >
              مشاوره انتخاب اکانت
            </button>
            <button
              type="button"
              aria-pressed={intent === 'request_tool'}
              onClick={() => setIntent('request_tool')}
            >
              درخواست ابزار ناموجود
            </button>
          </div>

          {trackingCode ? (
            <div className="support-form-success" role="status">
              <strong>پیام شما ثبت شد ✓</strong>
              <p>کد پیگیری: <b dir="ltr">{trackingCode}</b></p>
              <p>تیم {BUSINESS_PROFILE.brandNameFa} در ساعات پاسخگویی ({BUSINESS_PROFILE.supportHours}) با شما تماس می‌گیرد.</p>
              <button type="button" className="compare-clear-btn" onClick={() => setTrackingCode(null)}>ثبت پیام جدید</button>
            </div>
          ) : (
            <form className="support-inline-form" onSubmit={handleSubmit}>
              <label>
                <span>{intent === 'request_tool' ? 'نام ابزار یا سرویس موردنظر' : 'کاربرد یا سوال شما'}</span>
                <textarea
                  rows={3}
                  placeholder={
                    intent === 'request_tool'
                      ? 'مثلاً اکانت Perplexity Pro یا ابزار خاص دیگری که در کاتالوگ نیست...'
                      : 'مثلاً برای برنامه‌نویسی بین Cursor و ChatGPT Plus مردد هستم...'
                  }
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </label>
              <label>
                <span>شماره موبایل یا آیدی تلگرام</span>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="09123456789"
                  value={contact}
                  onChange={(event) => setContact(event.target.value)}
                />
              </label>
              {error && <p className="account-msg is-error">{error}</p>}
              <button type="submit" className="site-button" disabled={busy}>
                {busy ? 'در حال ثبت...' : 'ارسال درخواست'}
              </button>
            </form>
          )}
        </section>

        <section className="support-notes" aria-label="راهنمای دریافت پاسخ">
          <article><span>۰۱</span><h2>کاربردتان را بگویید</h2><p>متن، تصویر، ویدیو، صدا یا کدنویسی؛ کاربرد اصلی به انتخاب دقیق‌تر کمک می‌کند.</p></article>
          <article><span>۰۲</span><h2>پاسخ شفاف بگیرید</h2><p>بر اساس بودجه و نیاز واقعی، بهترین گزینه و نوع فعال‌سازی را معرفی می‌کنیم.</p></article>
          <article><span>۰۳</span><h2>با خیال راحت سفارش دهید</h2><p>تمام سفارش‌ها دارای کد پیگیری، ضمانت بازگشت وجه تا فعال‌سازی و اینماد رسمی هستند.</p></article>
        </section>
        <Link className="text-link support-back-link" href={ROUTES.products} prefetch={false}>بازگشت به کاتالوگ اکانت‌ها <span aria-hidden="true">←</span></Link>
      </main>
      <Footer />
    </div>
  );
}
