import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { NavigationBar, Footer } from '@/components/Layout';
import { createInquiry } from '@/lib/api';
import {
  BUSINESS_PROFILE,
  ENAMAD_VERIFY_URL,
  SUPPORT_EMAIL,
  SUPPORT_HOURS_LABEL,
  SUPPORT_URL,
} from '@/lib/constants';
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
        <title>پشتیبانی و مشاوره | فلوکسو</title>
        <meta
          name="description"
          content="گفت‌وگو با پشتیبانی رسمی فلوکسو در تلگرام، ایمیل یا ثبت درخواست مشاوره و سفارش ابزار ناموجود بدون نیاز به فیلترشکن."
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="support-page site-container">
        <section className="support-hero" aria-labelledby="support-title">
          <span className="eyebrow">پشتیبانی رسمی فلوکسو · {SUPPORT_HOURS_LABEL}</span>
          <h1 id="support-title">انتخاب سخت نیست؛<br /><span className="accent-text">سؤال درست را بپرسید.</span></h1>
          <p>اگر بین چند اکانت هوش مصنوعی مردد هستید، ابزار ناموجودی می‌خواهید یا به تلگرام دسترسی ندارید، همین‌جا با ما در ارتباط باشید.</p>
        </section>

        <section className="support-card" aria-labelledby="support-card-title">
          <div className="support-card-icon"><TelegramIcon color="currentColor" size={34} /></div>
          <div>
            <span className="eyebrow">سریع‌ترین کانال ارتباطی</span>
            <h2 id="support-card-title">گفت‌وگو در تلگرام</h2>
            <p>پاسخگویی {SUPPORT_HOURS_LABEL} · ایمیل رسمی: <a href={`mailto:${SUPPORT_EMAIL}`} className="support-email-link" dir="ltr">{SUPPORT_EMAIL}</a></p>
          </div>
          <a className="site-button" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">باز کردن تلگرام <span aria-hidden="true">↗</span></a>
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
                <a href={ENAMAD_VERIFY_URL} referrerPolicy="origin" target="_blank" rel="noopener" className="order-policy-link">
                  شناسه {BUSINESS_PROFILE.enamadId} (استعلام رسمی ↗)
                </a>
              </strong>
            </div>
            {BUSINESS_PROFILE.ownerName && (
              <div className="about-identity-item">
                <small>صاحب امتیاز</small>
                <strong>{BUSINESS_PROFILE.ownerName}</strong>
              </div>
            )}
            {BUSINESS_PROFILE.phone && (
              <div className="about-identity-item">
                <small>تلفن پشتیبانی</small>
                <strong dir="ltr">
                  <a href={`tel:${BUSINESS_PROFILE.phone.replace(/\s+/g, '')}`} className="order-policy-link">{BUSINESS_PROFILE.phone}</a>
                </strong>
              </div>
            )}
            {BUSINESS_PROFILE.address && (
              <div className="about-identity-item">
                <small>نشانی</small>
                <strong>{BUSINESS_PROFILE.address}</strong>
              </div>
            )}
            <div className="about-identity-item">
              <small>ایمیل رسمی و ساعات پاسخگویی</small>
              <strong>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="order-policy-link" dir="ltr">{SUPPORT_EMAIL}</a> · {SUPPORT_HOURS_LABEL}
              </strong>
            </div>
          </div>
        </section>

        <section id="no-vpn-form" className="support-form-card" aria-labelledby="support-form-title">
          <div className="support-form-head">
            <span className="eyebrow">مشاوره و درخواست بدون فیلترشکن</span>
            <h2 id="support-form-title">ثبت پیام برای تماس یا پیامک</h2>
            <p>بدون نیاز به تلگرام، درخواست خود را ثبت کنید تا در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) با شما ارتباط بگیریم.</p>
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
              <p>تیم فلوکسو در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) با شما تماس می‌گیرد.</p>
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
                      : 'مثلاً برای برنامه‌نویسی بین Cursor و Claude Pro مردد هستم...'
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
        <Link className="text-link support-back-link" href="/products">بازگشت به کاتالوگ اکانت‌ها <span aria-hidden="true">←</span></Link>
      </main>
      <Footer />
    </div>
  );
}
