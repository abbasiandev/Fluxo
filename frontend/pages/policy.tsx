import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import {
  BUSINESS_PROFILE,
  COMPLAINT_SLA_LABEL,
  DELIVERY_TIME_LABEL,
  ENAMAD_VERIFY_URL,
  MAX_DELIVERY_SLA_LABEL,
  REFUND_WINDOW_LABEL,
  SUPPORT_HOURS_LABEL,
  SUPPORT_URL,
  SUPPORT_USERNAME,
} from '@/lib/constants';

export default function PolicyPage() {
  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>قوانین خرید، شرایط تحویل، بازگشت وجه و حریم خصوصی | فلوکسو</title>
        <meta
          name="description"
          content="قوانین رسمی خرید مطابق ماده ۳۳ قانون تجارت الکترونیکی، شفافیت قیمت، نحوه و زمان تحویل دیجیتال، رویه لغو و بازگشت وجه، ثبت شکایات و حریم خصوصی در فلوکسو."
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="policy-page site-container">
        <header className="policy-hero">
          <span className="eyebrow">شفافیت معامله و حقوق خریداران</span>
          <h1>قوانین خرید، تحویل و <span className="accent-text">بازگشت وجه</span></h1>
          <p>
            مطابق ماده ۳۳ قانون تجارت الکترونیکی، تمام اطلاعات ضروری پیش از معامله، هزینه‌ها، زمان تحویل، شرایط انصراف و بازگشت وجه و راه‌های ثبت شکایت به‌صورت روشن و صریح در این صفحه درج شده است.
          </p>
        </header>

        <div className="policy-sections">
          <article id="about" className="policy-card">
            <span>۰۱</span>
            <h2>هویت و مشخصات کسب‌وکار</h2>
            <ul>
              <li>نام فروشگاه اینترنتی: <strong>{BUSINESS_PROFILE.brandNameFa} ({BUSINESS_PROFILE.brandNameEn})</strong> — دامنه رسمی: <strong dir="ltr">{BUSINESS_PROFILE.domain}</strong></li>
              <li>حوزه فعالیت: {BUSINESS_PROFILE.activityScope}</li>
              <li>شناسه نماد اعتماد الکترونیکی: <a href={ENAMAD_VERIFY_URL} referrerPolicy="origin" target="_blank" rel="noopener" className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.enamadId} (استعلام رسمی ↗)</a></li>
              <li>تاریخ اعطا و اعتبار نماد: <strong>{BUSINESS_PROFILE.enamadIssuedAt} تا {BUSINESS_PROFILE.enamadValidUntil}</strong></li>
              <li>تلفن پشتیبانی: <a href={`tel:${BUSINESS_PROFILE.phone.replace(/\s+/g, '')}`} className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.phone}</a></li>
              <li>پشتیبانی رسمی تلگرام: <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="order-policy-link" dir="ltr">@{SUPPORT_USERNAME} ↗</a> · ساعات پاسخگویی: <strong>{SUPPORT_HOURS_LABEL}</strong></li>
            </ul>
          </article>

          <article id="terms" className="policy-card">
            <span>۰۲</span>
            <h2>قوانین عمومی خرید و شفافیت قیمت</h2>
            <ul>
              <li>پیش از ثبت سفارش و پرداخت، نام سرویس، مدت اعتبار، نوع فعال‌سازی (ایمیل شخصی یا اکانت آماده)، پیش‌نیاز فنی (مانند نیاز به آی‌پی غیرایرانی) و قیمت نهایی در صفحه محصول و پنجره ثبت سفارش نمایش داده می‌شود.</li>
              <li><strong>قیمت‌های نمایش‌داده‌شده به تومان، قیمت نهایی هستند.</strong> هزینه ارسال دیجیتال، مالیات یا کارمزد پنهان دریافت نمی‌شود (۰ تومان).</li>
              <li>قیمت‌ها بر پایه نرخ روز ارز محاسبه و به‌روزرسانی می‌شوند؛ مبلغ معتبر برای هر معامله، دقیقاً مبلغی است که هنگام ثبت و پرداخت سفارش نمایش داده و در رسید ثبت می‌شود.</li>
              <li>مسئولیت واردکردن دقیق شماره موبایل، ایمیل فعال‌سازی و رعایت قوانین استفاده سرویس‌دهنده اصلی بر عهده خریدار است و ثبت سفارش به منزله مطالعه و پذیرش مشخصات محصول و این قوانین محسوب می‌شود.</li>
              <li>در سفارش‌های حساس یا پرداخت‌های مشکوک، فلوکسو ممکن است به‌منظور پیشگیری از تقلب و فیشینگ، تطابق مالکیت شماره موبایل ثبت‌شده با کارت بانکی پرداخت‌کننده را پیش از فعال‌سازی بررسی کند.</li>
            </ul>
          </article>

          <article id="delivery" className="policy-card">
            <span>۰۳</span>
            <h2>روش و زمان تحویل سفارش‌های دیجیتال</h2>
            <ul>
              <li>تمامی محصولات فلوکسو به‌صورت <strong>دیجیتال و الکترونیکی</strong> ارائه می‌شوند و ارسال فیزیکی ندارند.</li>
              <li>سفارش‌های تاییدشده معمولاً <strong>{DELIVERY_TIME_LABEL}</strong> در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) فعال و تحویل داده می‌شوند. حداکثر زمان تحویل در شرایط خاص یا روزهای تعطیل <strong>{MAX_DELIVERY_SLA_LABEL}</strong> است.</li>
              <li>در اشتراک‌های «روی ایمیل شخصی»، فعال‌سازی پس از هماهنگی مستقیم با خریدار انجام می‌شود و در سرویس‌های «اکانت آماده»، مشخصات دسترسی اختصاصی برای خریدار ارسال می‌گردد.</li>
              <li>پس از ثبت هر سفارش یک <strong>کد پیگیری یکتا</strong> (`FLX-...`) صادر می‌شود که از صفحه <Link href="/account#track" className="order-policy-link">پیگیری سفارش</Link> قابل استعلام است.</li>
            </ul>
          </article>

          <article id="warranty" className="policy-card">
            <span>۰۴</span>
            <h2>شرایط لغو سفارش، انصراف و بازگشت وجه</h2>
            <ul>
              <li><strong>پیش از شروع فعال‌سازی:</strong> خریدار حق لغو سفارش را دارد و در صورت انصراف پیش از تحویل یا عدم امکان فعال‌سازی از سمت فلوکسو، <strong>۱۰۰٪ مبلغ پرداختی ظرف {REFUND_WINDOW_LABEL}</strong> به همان حساب بانکی مبدا بازگردانده می‌شود (یا در صورت درخواست کاربر به‌عنوان اعتبار خرید ثبت می‌گردد).</li>
              <li><strong>عدم تحویل، مغایرت یا پرداخت تکراری:</strong> در صورت تحویل سرویس مغایر با مشخصات صفحه محصول، عدم تحویل در حداکثر زمان مقرر ({MAX_DELIVERY_SLA_LABEL})، بروز اختلال فنی خارج از استفاده نادرست کاربر یا پرداخت ناموفق و تکراری، فلوکسو متعهد به تعویض سالم یا عودت کامل / تناسبی وجه است.</li>
              <li><strong>پس از فعال‌سازی و تحویل سالم دیجیتال:</strong> مطابق ماهیت مصرفی خدمات دیجیتال، پس از فعال‌سازی موفق روی ایمیل کاربر یا تحویل مشخصات اکانت سالم، امکان انصراف سلیقه‌ای، خرید تکراری یا تغییر نظر وجود ندارد.</li>
              <li><strong>موارد خارج از شمول ضمانت:</strong> تغییر غیرمجاز رمز عبور یا اطلاعات امنیتی در اکانت‌های اشتراکی/آماده برخلاف راهنما، استفاده از سرویس‌های تحریم‌شده بدون آی‌پی مناسب، نقض قوانین سرویس‌دهنده اصلی یا تغییرات سیاست سراسری از سمت شرکت ارائه‌دهنده اصلی مشمول ضمانت نیست.</li>
            </ul>
          </article>

          <article id="complaints" className="policy-card">
            <span>۰۵</span>
            <h2>ثبت و پیگیری شکایات و حل اختلاف</h2>
            <ul>
              <li>در صورت وجود هرگونه ایراد، تاخیر، مغایرت یا شکایت، کد پیگیری سفارش و شرح موضوع را از طریق تلفن پشتیبانی (<a href={`tel:${BUSINESS_PROFILE.phone.replace(/\s+/g, '')}`} className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.phone}</a>) یا پشتیبانی رسمی تلگرام (<a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="order-policy-link" dir="ltr">@{SUPPORT_USERNAME} ↗</a>) ارسال نمایید.</li>
              <li>تمامی شکایات ثبت‌شده در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) و ظرف <strong>{COMPLAINT_SLA_LABEL}</strong> بررسی و نتیجه به‌صورت مکتوب اعلام می‌شود.</li>
              <li>کاربران همچنین می‌توانند از طریق لینک رسمی نماد اعتماد الکترونیکی (<a href={ENAMAD_VERIFY_URL} referrerPolicy="origin" target="_blank" rel="noopener" className="order-policy-link" dir="ltr">شناسه {BUSINESS_PROFILE.enamadId}</a>) نسبت به استعلام و پیگیری اقدام کنند.</li>
            </ul>
          </article>

          <article id="privacy" className="policy-card">
            <span>۰۶</span>
            <h2>حریم خصوصی و امنیت اطلاعات کاربران</h2>
            <ul>
              <li>فلوکسو فقط حداقل اطلاعات لازم (شماره موبایل برای کد پیگیری/ورود و ایمیل موردنیاز فعال‌سازی) را دریافت می‌کند.</li>
              <li>اطلاعات شخصی، شماره تماس و سوابق سفارش شما تحت هیچ شرایطی فروخته یا در اختیار شخص و مجموعه ثالثی قرار نمی‌گیرد.</li>
              <li>اطلاعات کارت بانکی صرفاً در صفحه امن درگاه رسمی شبکه شاپرک (زرین‌پال) وارد می‌شود و فلوکسو هیچ دسترسی به رمز یا اطلاعات حساس کارت شما ندارد.</li>
              <li>توصیه می‌شود پس از فعال‌سازی اشتراک روی ایمیل شخصی، در صورت استفاده از رمز موقت آن را تغییر دهید و احراز هویت دو مرحله‌ای را فعال نگه دارید.</li>
            </ul>
          </article>
        </div>

        <div className="policy-actions">
          <Link href="/about" className="site-button">
            مشاهده صفحه درباره ما ←
          </Link>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="text-link">
            گفت‌وگو با پشتیبانی در تلگرام <span aria-hidden="true">↗</span>
          </a>
          <Link href="/products" className="text-link">
            بازگشت به کاتالوگ اکانت‌ها <span aria-hidden="true">←</span>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
