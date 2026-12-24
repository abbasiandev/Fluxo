import type { GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { startTransition, useEffect, useMemo, useState } from 'react';
import { NavigationBar, Footer } from '@/components/Layout';
import WebGLHero from '@/components/WebGLHero';
import NeedFinder from '@/components/NeedFinder';
import Catalog from '@/components/Products/Catalog';
import SmartBundles from '@/components/Products/SmartBundles';
import { ArticleCard, type ArticlePreview } from '@/components/Articles/ArticleCard';
import { products } from '@/data/products';
import { SITE_URL, SUPPORT_HOURS_LABEL, TOP_PRODUCT_SLUGS } from '@/lib/constants';
import {
  applyCatalogPriceOverrides,
  getCachedLivePrices,
  loadLiveCatalog,
} from '@/lib/live-prices';

const HOME_FAQS = [
  {
    q: 'اکانت‌ها روی ایمیل شخصی فعال می‌شوند یا اکانت آماده هستند؟',
    a: 'بسته به نوع سرویس، بسیاری از اشتراک‌ها مستقیم روی ایمیل شخصی شما فعال می‌شوند و برای برخی سرویس‌ها اکانت آماده تحویل داده می‌شود. نوع فعال‌سازی در صفحه هر محصول و جدول مقایسه مشخص است.',
  },
  {
    q: 'نحوه تحویل و فعال‌سازی سفارش چگونه است؟',
    a: `پس از ثبت و تایید سفارش، تیم پشتیبانی در ساعات پاسخگویی (${SUPPORT_HOURS_LABEL}) با شما هماهنگ کرده و اشتراک را فعال و تحویل می‌دهد.`,
  },
  {
    q: 'آیا اکانت‌ها ضمانت و پشتیبانی دارند؟',
    a: 'بله؛ تمامی سفارش‌ها با ضمانت فعال‌سازی و پشتیبانی در طول مدت اشتراک ارائه می‌شوند. جزئیات کامل در صفحه قوانین و ضمانت قرار دارد.',
  },
  {
    q: 'قیمت‌ها بر چه اساسی محاسبه می‌شوند؟',
    a: 'قیمت‌ها به‌صورت شفاف بر پایه نرخ روز دلار و با کارمزد ثابت محاسبه و به‌روزرسانی می‌شوند تا همیشه منصفانه و رقابتی باشند.',
  },
  {
    q: 'اگر ندانم کدام ابزار برای کارم مناسب‌تر است چه کار کنم؟',
    a: 'کافی است در بخش «انتخاب سریع» بالای صفحه هدفتان را بزنید یا از دکمه مشاوره رایگان در تلگرام استفاده کنید تا دقیق‌ترین گزینه را معرفی کنیم.',
  },
];

const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'فلوکسو | Fluxo',
  url: `${SITE_URL}/`,
  inLanguage: 'fa-IR',
};

const HOME_FAQ_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: HOME_FAQS.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.a,
    },
  })),
};

export const getStaticProps: GetStaticProps<{ featuredArticles: ArticlePreview[] }> = async () => {
  const { getUnifiedPosts } = await import('@/data/unified-posts');
  const featuredArticles: ArticlePreview[] = getUnifiedPosts()
    .slice(0, 3)
    .map((post, index) => ({
      id: index + 1,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      category:
        post.category === 'guides'
          ? 'guide'
          : post.category === 'tips'
          ? 'tutorial'
          : (post.category as ArticlePreview['category']),
      imagePath: post.coverImage,
      readTime: post.readTime,
      publishDate: post.publishedAt,
    }));
  return { props: { featuredArticles } };
};

export default function HomePage({ featuredArticles }: { featuredArticles: ArticlePreview[] }) {
  const router = useRouter();
  const [liveProducts, setLiveProducts] = useState(() => {
    const cached = getCachedLivePrices();
    return cached ? applyCatalogPriceOverrides(products, cached) : products;
  });

  useEffect(() => {
    let cancelled = false;
    loadLiveCatalog(products)
      .then((updated) => {
        if (!cancelled) startTransition(() => setLiveProducts(updated));
      })
      .catch(() => undefined);

    const warmProductChunk = () => {
      if (cancelled) return;
      router.prefetch('/products/chatgpt-plus').catch(() => undefined);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(warmProductChunk, { timeout: 2500 });
    } else {
      timerId = setTimeout(warmProductChunk, 1500);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) clearTimeout(timerId);
    };
  }, [router]);

  const featuredProducts = useMemo(
    () =>
      TOP_PRODUCT_SLUGS.map((slug) => liveProducts.find((item) => item.slug === slug)).filter(
        (item): item is (typeof liveProducts)[number] => Boolean(item),
      ),
    [liveProducts],
  );

  return (
    <div className="rive-home">
      <Head>
        <title>فلوکسو — انتخاب هوشمند اکانت AI، ساده، شفاف و مطمئن</title>
        <meta
          name="description"
          content="نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی هوش مصنوعی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید."
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_LD) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOME_FAQ_LD) }}
        />
      </Head>
      <NavigationBar />
      <main id="main-content" tabIndex={-1}>
        <WebGLHero featuredProducts={featuredProducts} />

        <NeedFinder products={liveProducts} />

        <section id="products" className="catalog-section" aria-labelledby="catalog-title">
          <div className="site-container">
            <h2 id="catalog-title" className="sr-only">اکانت‌های هوش مصنوعی و سایر سرویس‌های دیجیتال</h2>
            <Catalog products={liveProducts} initialLimit={12} />
          </div>
        </section>

        <SmartBundles products={liveProducts} />

        <section id="faq" className="home-process-faq site-container" aria-labelledby="process-title">
          <div className="process-header">
            <span className="eyebrow">۰۳ · مسیر ساده خرید و پاسخ به سوالات</span>
            <h2 id="process-title">در ۳ قدم ساده، <span className="accent-text">فعال و آماده استفاده.</span></h2>
          </div>

          <div className="simple-steps-grid">
            <article className="simple-step-card">
              <span>۰۱</span>
              <h3>نیازتان را پیدا کنید</h3>
              <p>با انتخاب سریع یا مقایسه کنار هم در کاتالوگ، بهترین ابزار را متناسب با بودجه و کاربردتان انتخاب کنید.</p>
            </article>
            <article className="simple-step-card">
              <span>۰۲</span>
              <h3>سفارش را ثبت کنید</h3>
              <p>در صفحه محصول کد پیگیری اختصاصی بگیرید و سفارش را آنلاین در سایت یا از طریق تلگرام ثبت کنید.</p>
            </article>
            <article className="simple-step-card">
              <span>۰۳</span>
              <h3>فعال‌سازی با ضمانت</h3>
              <p>پس از تایید سفارش و هماهنگی پشتیبانی، اشتراک شما فعال می‌شود و در طول دوره همراه شما هستیم.</p>
            </article>
          </div>

          <div className="faq-list" aria-label="سوالات پرتکرار">
            {HOME_FAQS.map((item) => (
              <details key={item.q} className="faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>

          <div className="faq-policy-link">
            <Link href="/policy" prefetch={false} className="text-link">
              مشاهده شرایط ضمانت، بازگشت وجه و حریم خصوصی <span aria-hidden="true">←</span>
            </Link>
          </div>
        </section>

        <section id="articles" className="guides-section site-container" aria-labelledby="guides-title">
          <div className="editorial-heading">
            <span className="eyebrow">۰۴ · راهنمای انتخاب</span>
            <h2 id="guides-title">کمتر جست‌وجو کنید.<br /><span className="accent-text">بهتر انتخاب کنید.</span></h2>
            <p>راهنماها و مقایسه‌هایی برای فهمیدن تفاوت ابزارها قبل از خرید.</p>
          </div>
          <div className="home-article-grid" id="article-grid">
            {featuredArticles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
          <div className="guides-more-link">
            <Link href="/blog" prefetch={false} className="site-button">
              مشاهده همه راهنماها و مقایسه‌ها <span aria-hidden="true">←</span>
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
