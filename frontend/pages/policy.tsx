import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import {
  BUSINESS_PROFILE,
  COMPLAINT_SLA_LABEL,
  REFUND_WINDOW_LABEL,
  ROUTES,
  WITHDRAWAL_DAYS_LABEL,
} from '@/lib/constants';

export default function PolicyPage() {
  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{`قوانین و مقررات | ${BUSINESS_PROFILE.brandNameFa}`}</title>
        <meta
          name="description"
          content={`قوانین و مقررات ${BUSINESS_PROFILE.brandNameFa} مطابق ماده ۳۳ و ماده ۳۷ قانون تجارت الکترونیکی؛ حق انصراف ${WITHDRAWAL_DAYS_LABEL}، شفافیت قیمت، نحوه تحویل دیجیتال، ثبت شکایات و حریم خصوصی.`}
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="policy-page site-container">
        <header className="policy-hero">
          <span className="eyebrow">شفافیت معامله و حقوق خریداران</span>
          <h1>قوانین و <span className="accent-text">مقررات</span></h1>
          <p>
            مطابق <strong>ماده ۳۳ و ماده ۳۷ قانون تجارت الکترونیکی</strong> جمهوری اسلامی ایران، تمامی اطلاعات ضروری پیش از معامله، هزینه‌ها، نحوه تحویل دیجیتال، حق انصراف {WITHDRAWAL_DAYS_LABEL}، شرایط بازگشت وجه و راه‌های ثبت شکایت به‌صورت روشن و صریح در این صفحه درج شده است.
          </p>
        </header>

        <div className="policy-sections">
          <article id="about" className="policy-card">
            <span>۰۱</span>
            <h2>هویت و مشخصات تامین‌کننده (ماده ۳۳ قانون تجارت الکترونیکی)</h2>
            <ul>
              <li>نام فروشگاه اینترنتی: <strong>{BUSINESS_PROFILE.brandNameFa} ({BUSINESS_PROFILE.brandNameEn})</strong> — دامنه رسمی: <strong dir="ltr">{BUSINESS_PROFILE.domain}</strong></li>
              <li>حوزه فعالیت: {BUSINESS_PROFILE.activityScope}</li>
              <li>شناسه نماد اعتماد الکترونیکی: <a href={BUSINESS_PROFILE.enamadVerifyUrl} referrerPolicy="origin" target="_blank" className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.enamadId} (استعلام رسمی ↗)</a></li>
              <li>تاریخ اعطا و اعتبار نماد: <strong>{BUSINESS_PROFILE.enamadIssuedAt} تا {BUSINESS_PROFILE.enamadValidUntil}</strong></li>
              <li>تلفن پشتیبانی: <a href={BUSINESS_PROFILE.phoneHref} className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.phone}</a></li>
              <li>پست الکترونیکی رسمی: <a href={BUSINESS_PROFILE.emailHref} className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.email}</a></li>
              <li>پشتیبانی رسمی تلگرام: <a href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer" className="order-policy-link" dir="ltr">@{BUSINESS_PROFILE.telegramUsername} ↗</a> · ساعات پاسخگویی: <strong>{BUSINESS_PROFILE.supportHours}</strong></li>
            </ul>
          </article>

          <article id="terms" className="policy-card">
            <span>۰۲</span>
            <h2>اطلاعات پیش از معامله، شفافیت قیمت و شرایط سفارش (ماده ۳۳)</h2>
            <ul>
              <li>پیش از ثبت سفارش و پرداخت، مشخصات اصلی سرویس، مدت اعتبار، نوع فعال‌سازی (ایمیل شخصی یا اکانت آماده)، پیش‌نیازهای فنی (مانند نیاز به آی‌پی غیرایرانی) و قیمت نهایی در صفحه محصول و پنجره ثبت سفارش به‌طور شفاف نمایش داده می‌شود.</li>
              <li><strong>قیمت‌های نمایش‌داده‌شده به تومان، قیمت نهایی هستند.</strong> هزینه ارسال دیجیتال، مالیات یا کارمزد پنهان دریافت نمی‌شود (۰ تومان).</li>
              <li>مدت اعتبار پیشنهاد و قیمت: قیمت‌ها بر پایه نرخ روز ارز محاسبه و به‌روزرسانی می‌شوند؛ مبلغ معتبر برای هر معامله، دقیقاً مبلغی است که هنگام ثبت سفارش و انتقال به درگاه پرداخت نمایش داده و در رسید ثبت می‌شود.</li>
              <li>روش پرداخت: پرداخت‌ها صرفاً از طریق درگاه رسمی و امن شبکه شاپرک (زرین‌پال) انجام می‌گیرد.</li>
              <li>مسئولیت واردکردن دقیق شماره موبایل، ایمیل فعال‌سازی و رعایت قوانین استفاده سرویس‌دهنده اصلی بر عهده خریدار است و ثبت سفارش به منزله مطالعه و پذیرش مشخصات محصول و این قوانین و مقررات محسوب می‌شود.</li>
              <li>در سفارش‌های حساس یا پرداخت‌های مشکوک، {BUSINESS_PROFILE.brandNameFa} ممکن است به‌منظور پیشگیری از تقلب و فیشینگ، تطابق مالکیت شماره موبایل ثبت‌شده با کارت بانکی پرداخت‌کننده را پیش از فعال‌سازی بررسی کند.</li>
            </ul>
          </article>

          <article id="delivery" className="policy-card">
            <span>۰۳</span>
            <h2>نحوه و شرایط تحویل سفارش‌های دیجیتال (ماده ۳۳)</h2>
            <ul>
              <li>تمامی محصولات {BUSINESS_PROFILE.brandNameFa} به‌صورت <strong>دیجیتال و الکترونیکی</strong> ارائه می‌شوند و ارسال فیزیکی ندارند.</li>
              <li>سفارش‌های تاییدشده پس از بررسی و هماهنگی پشتیبانی در ساعات پاسخگویی ({BUSINESS_PROFILE.supportHours}) به‌صورت الکترونیکی فعال و تحویل داده می‌شوند.</li>
              <li>در اشتراک‌های «روی ایمیل شخصی»، فعال‌سازی پس از هماهنگی مستقیم با خریدار انجام می‌شود و در سرویس‌های «اکانت آماده»، مشخصات دسترسی اختصاصی برای خریدار ارسال می‌گردد.</li>
              <li>پس از ثبت هر سفارش یک <strong>کد پیگیری یکتا</strong> (<code dir="ltr">FLX-...</code>) صادر می‌شود که از صفحه <Link href={ROUTES.trackOrder} prefetch={false} className="order-policy-link">پیگیری سفارش</Link> قابل استعلام است.</li>
            </ul>
          </article>

          <article id="warranty" className="policy-card">
            <span>۰۴</span>
            <h2>حق انصراف (ماده ۳۷)، استثنای خدمات دیجیتال (ماده ۳۸) و بازگشت وجه</h2>
            <ul>
              <li><strong>حق انصراف {WITHDRAWAL_DAYS_LABEL} (ماده ۳۷ قانون تجارت الکترونیکی):</strong> در هر معامله از راه دور، مصرف‌کننده مطابق ماده ۳۷ قانون تجارت الکترونیکی حداقل <strong>{WITHDRAWAL_DAYS_LABEL}</strong> برای انصراف از معامله بدون پرداخت جریمه یا ارائه دلیل حق دارد. در صورتی که هنوز فعال‌سازی یا تحویل دیجیتال سفارش آغاز نشده باشد، خریدار می‌تواند از طریق تلفن، ایمیل رسمی یا تلگرام درخواست انصراف دهد و <strong>۱۰۰٪ مبلغ پرداختی ظرف {REFUND_WINDOW_LABEL}</strong> به همان حساب بانکی مبدا بازگردانده می‌شود (یا در صورت درخواست کاربر به‌عنوان اعتبار خرید ثبت می‌گردد).</li>
              <li><strong>استثنای قانونی خدمات دیجیتال تحویل‌شده (ماده ۳۸ قانون تجارت الکترونیکی):</strong> مطابق بندهای ماده ۳۸ قانون تجارت الکترونیکی درباره خدمات و کالاهای مصرفی دیجیتال، در صورتی که اجرای خدمات یا فعال‌سازی اشتراک با درخواست و رضایت صریح خریدار پیش از پایان مهلت {WITHDRAWAL_DAYS_LABEL} آغاز و به‌طور سالم و مطابق مشخصات روی ایمیل یا اکانت خریدار تحویل شده باشد، حق انصراف سلیقه‌ای، خرید تکراری یا تغییر نظر پس از تحویل سالم مشمول استثنا بوده و قابل اعمال نیست.</li>
              <li><strong>عدم تحویل، مغایرت، نقص فنی یا پرداخت تکراری:</strong> در صورت تحویل سرویس مغایر با مشخصات صفحه محصول، عدم امکان تحویل یا فعال‌سازی از سمت {BUSINESS_PROFILE.brandNameFa}، بروز اختلال فنی خارج از استفاده نادرست کاربر یا پرداخت ناموفق و تکراری، {BUSINESS_PROFILE.brandNameFa} متعهد به تعویض سالم یا عودت کامل / تناسبی وجه ظرف {REFUND_WINDOW_LABEL} است.</li>
              <li><strong>موارد خارج از شمول ضمانت:</strong> تغییر غیرمجاز رمز عبور یا اطلاعات امنیتی در اکانت‌های اشتراکی/آماده برخلاف راهنما، استفاده از سرویس‌های تحریم‌شده بدون آی‌پی مناسب، نقض قوانین سرویس‌دهنده اصلی یا تغییرات سیاست سراسری از سمت شرکت ارائه‌دهنده اصلی مشمول ضمانت نیست.</li>
            </ul>
          </article>

          <article id="complaints" className="policy-card">
            <span>۰۵</span>
            <h2>ثبت و پیگیری شکایات و حل اختلاف</h2>
            <ul>
              <li>در صورت وجود هرگونه ایراد، تاخیر، مغایرت یا شکایت، کد پیگیری سفارش و شرح موضوع را از طریق تلفن پشتیبانی (<a href={BUSINESS_PROFILE.phoneHref} className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.phone}</a>)، پست الکترونیکی رسمی (<a href={BUSINESS_PROFILE.emailHref} className="order-policy-link" dir="ltr">{BUSINESS_PROFILE.email}</a>) یا پشتیبانی رسمی تلگرام (<a href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer" className="order-policy-link" dir="ltr">@{BUSINESS_PROFILE.telegramUsername} ↗</a>) ارسال نمایید.</li>
              <li>تمامی شکایات ثبت‌شده در ساعات پاسخگویی ({BUSINESS_PROFILE.supportHours}) و ظرف <strong>{COMPLAINT_SLA_LABEL}</strong> بررسی و نتیجه به‌صورت مکتوب اعلام می‌شود.</li>
              <li>کاربران همچنین می‌توانند از طریق لینک رسمی نماد اعتماد الکترونیکی (<a href={BUSINESS_PROFILE.enamadVerifyUrl} referrerPolicy="origin" target="_blank" className="order-policy-link" dir="ltr">شناسه {BUSINESS_PROFILE.enamadId}</a>) نسبت به استعلام و پیگیری اقدام کنند.</li>
            </ul>
          </article>

          <article id="privacy" className="policy-card">
            <span>۰۶</span>
            <h2>حریم خصوصی و امنیت اطلاعات کاربران</h2>
            <ul>
              <li>{BUSINESS_PROFILE.brandNameFa} فقط حداقل اطلاعات لازم (شماره موبایل برای کد پیگیری/ورود و ایمیل موردنیاز فعال‌سازی) را دریافت می‌کند.</li>
              <li>اطلاعات شخصی، شماره تماس، ایمیل و سوابق سفارش شما تحت هیچ شرایطی فروخته یا در اختیار شخص و مجموعه ثالثی قرار نمی‌گیرد.</li>
              <li>اطلاعات کارت بانکی صرفاً در صفحه امن درگاه رسمی شبکه شاپرک (زرین‌پال) وارد می‌شود و {BUSINESS_PROFILE.brandNameFa} هیچ دسترسی به رمز یا اطلاعات حساس کارت شما ندارد.</li>
              <li>توصیه می‌شود پس از فعال‌سازی اشتراک روی ایمیل شخصی، در صورت استفاده از رمز موقت آن را تغییر دهید و احراز هویت دو مرحله‌ای را فعال نگه دارید.</li>
            </ul>
          </article>
        </div>

        <div className="policy-actions">
          <Link href={ROUTES.about} prefetch={false} className="site-button">
            مشاهده صفحه درباره ما ←
          </Link>
          <a href={BUSINESS_PROFILE.telegramUrl} target="_blank" rel="noopener noreferrer" className="text-link">
            گفت‌وگو با پشتیبانی در تلگرام <span aria-hidden="true">↗</span>
          </a>
          <Link href={ROUTES.products} prefetch={false} className="text-link">
            بازگشت به کاتالوگ اکانت‌ها <span aria-hidden="true">←</span>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
