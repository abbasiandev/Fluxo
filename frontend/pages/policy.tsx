import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { SUPPORT_URL } from '@/lib/constants';

export default function PolicyPage() {
  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>قوانین، ضمانت و حریم خصوصی | فلوکسو</title>
        <meta
          name="description"
          content="شرایط خرید و فعال‌سازی اکانت‌های هوش مصنوعی، ضمانت اصالت و بازگشت وجه و سیاست حریم خصوصی فلوکسو."
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1} className="policy-page site-container">
        <header className="policy-hero">
          <span className="eyebrow">شفافیت و اعتماد</span>
          <h1>قوانین، ضمانت و <span className="accent-text">حریم خصوصی</span></h1>
          <p>
            برای اینکه با خیال راحت انتخاب کنید، تمام قوانین خرید، فعال‌سازی، ضمانت بازگشت وجه و حفاظت از اطلاعات کاربران را ساده و شفاف اینجا آورده‌ایم.
          </p>
        </header>

        <div className="policy-sections">
          <article id="terms" className="policy-card">
            <span>۰۱</span>
            <h2>قوانین خرید و فعال‌سازی</h2>
            <ul>
              <li>پیش از نهایی‌کردن سفارش، نام ابزار، مدت اعتبار، نوع فعال‌سازی (ایمیل شخصی یا اکانت آماده) و قیمت نهایی در صفحه محصول نمایش داده می‌شود.</li>
              <li>قیمت‌ها بر پایه نرخ روز ارز محاسبه و به‌روزرسانی می‌شوند؛ مبلغ نهایی شما همان قیمتی است که هنگام ثبت و تایید سفارش اعلام می‌گردد.</li>
              <li>در سفارش‌هایی که روی ایمیل شخصی فعال می‌شوند، هماهنگی فقط از طریق پشتیبانی رسمی تلگرام انجام می‌پذیرد و اطلاعات دسترسی فقط برای فعال‌سازی استفاده می‌شود.</li>
              <li>رعایت قوانین استفاده سرویس‌دهنده اصلی (عدم استفاده مغایر با قوانین بین‌المللی یا اشتراک‌گذاری اکانت اختصاصی) بر عهده کاربر است.</li>
            </ul>
          </article>

          <article id="warranty" className="policy-card">
            <span>۰۲</span>
            <h2>ضمانت اصالت و بازگشت وجه</h2>
            <ul>
              <li>تمام اکانت‌ها و اشتراک‌های ارائه‌شده با ضمانت فعال‌سازی سالم و پشتیبانی در طول دوره اشتراک تحویل داده می‌شوند.</li>
              <li>در صورتی که فعال‌سازی سفارش به هر دلیل از سمت فلوکسو امکان‌پذیر نباشد، مبلغ پرداختی به‌صورت کامل بازگردانده می‌شود.</li>
              <li>اگر در طول دوره اشتراک اختلالی خارج از استفاده نادرست کاربر رخ دهد، تیم پشتیبانی بررسی و در صورت تایید، اکانت را جایگزین یا مبلغ باقیمانده را محاسبه و عودت می‌دهد.</li>
              <li>پس از فعال‌سازی سالم و تحویل سرویس، به دلیل ماهیت دیجیتال اشتراک‌ها امکان انصراف سلیقه‌ای وجود ندارد.</li>
            </ul>
          </article>

          <article id="privacy" className="policy-card">
            <span>۰۳</span>
            <h2>حریم خصوصی کاربران</h2>
            <ul>
              <li>فلوکسو فقط حداقل اطلاعات لازم (مانند شماره موبایل برای پیگیری اختیاری یا ایمیل موردنیاز فعال‌سازی) را دریافت می‌کند.</li>
              <li>اطلاعات شخصی، شماره تماس و سوابق سفارش شما تحت هیچ شرایطی در اختیار شخص یا مجموعه ثالثی قرار نمی‌گیرد.</li>
              <li>توصیه می‌شود پس از فعال‌سازی اشتراک روی ایمیل شخصی، در صورت تمایل رمز عبور موقت خود را تغییر دهید و احراز هویت دو مرحله‌ای را فعال نگه دارید.</li>
            </ul>
          </article>
        </div>

        <div className="policy-actions">
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="site-button">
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
