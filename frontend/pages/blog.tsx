import type { GetStaticProps } from 'next';
import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { ArticleCard } from '@/components/Articles/ArticleCard';
import { BUSINESS_PROFILE, ROUTES, SITE_URL, SUPPORT_URL } from '@/lib/constants';
import { BLOG_CATEGORIES, type PostSummary } from '../data/blog-categories';

export const getStaticProps: GetStaticProps<{ posts: PostSummary[] }> = async () => {
  const { getUnifiedPosts } = await import('../data/unified-posts');
  const posts: PostSummary[] = getUnifiedPosts().map((post) => ({
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    coverImage: post.coverImage,
    category: post.category,
    publishedAt: post.publishedAt,
    readTime: post.readTime,
  }));
  return { props: { posts } };
};

export default function Blog({ posts }: { posts: PostSummary[] }) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPosts = posts.filter((post) => {
    const matchesCategory = selectedCategory === 'all' || post.category === selectedCategory;
    const normalized = searchQuery.trim().toLocaleLowerCase();
    const matchesSearch =
      !normalized ||
      post.title.toLocaleLowerCase().includes(normalized) ||
      post.excerpt.toLocaleLowerCase().includes(normalized);
    return matchesCategory && matchesSearch;
  });

  const canonicalUrl = `${SITE_URL}/blog/`;

  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{`راهنمای انتخاب اکانت هوش مصنوعی | ${BUSINESS_PROFILE.brandNameFa}`}</title>
        <meta
          name="description"
          content={`راهنماها و مقایسه‌های ${BUSINESS_PROFILE.brandNameFa} برای انتخاب سریع‌تر اکانت هوش مصنوعی مناسب کار شما.`}
        />
        <meta
          name="keywords"
          content="بلاگ هوش مصنوعی, راهنمای ChatGPT, آموزش AI, مقایسه هوش مصنوعی, راهنمای Cursor, نکات AI"
        />
        <link rel="canonical" href={canonicalUrl} key="canonical" />
        <meta property="og:title" content={`راهنمای انتخاب اکانت هوش مصنوعی | ${BUSINESS_PROFILE.brandNameFa}`} key="og:title" />
        <meta
          property="og:description"
          content={`راهنماها و مقایسه‌های ${BUSINESS_PROFILE.brandNameFa} برای انتخاب سریع‌تر اکانت هوش مصنوعی مناسب کار شما.`}
          key="og:description"
        />
        <meta property="og:url" content={canonicalUrl} key="og:url" />
        <meta property="og:type" content="website" key="og:type" />
      </Head>

      <NavigationBar />

      <main id="main-content" tabIndex={-1} className="blog-page-main site-container">
        <header className="blog-hero">
          <span className="eyebrow">راهنماها و مقایسه‌های تخصصی</span>
          <h1>
            راهنمای انتخاب <span className="accent-text">{BUSINESS_PROFILE.brandNameFa}</span>
          </h1>
          <p>قبل از خرید، تفاوت ابزارها، کاربرد هر اکانت و بهترین گزینه متناسب با نیازتان را سریع‌تر بفهمید.</p>
        </header>

        <section className="blog-controls" aria-label="جست‌وجو و دسته‌بندی مقالات">
          <div className="catalog-search">
            <label htmlFor="blog-search" className="sr-only">جستجو در مقالات</label>
            <input
              id="blog-search"
              type="search"
              placeholder="جستجو در راهنماها و مقایسه‌ها..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </div>

          <div className="catalog-filters" role="group" aria-label="دسته‌بندی مقالات">
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
            >
              همه مقالات
            </button>
            {BLOG_CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat.id}
                aria-pressed={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </section>

        {filteredPosts.length > 0 ? (
          <section className="home-article-grid" aria-label="فهرست مقالات">
            {filteredPosts.map((post, index) => (
              <ArticleCard
                key={post.slug}
                headingAs="h2"
                eagerAfterLoad={index < 3}
                article={{
                  id: index + 1,
                  slug: post.slug,
                  title: post.title,
                  excerpt: post.excerpt,
                  category: post.category,
                  imagePath: post.coverImage,
                  readTime: post.readTime,
                  publishDate: post.publishedAt,
                }}
              />
            ))}
          </section>
        ) : (
          <section className="blog-empty-card" role="status">
            <h2>نتیجه‌ای یافت نشد</h2>
            <p>مقاله‌ای با این عبارت یا دسته‌بندی پیدا نشد. می‌توانید فیلترها را پاک کنید.</p>
            <button
              type="button"
              className="compare-clear-btn"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
            >
              نمایش همه مقالات
            </button>
          </section>
        )}

        <section className="blog-cta-card" aria-labelledby="blog-cta-title">
          <span className="eyebrow">مشاوره رایگان پیش از خرید</span>
          <h2 id="blog-cta-title">هنوز مطمئن نیستید کدام اکانت مناسب‌تر است؟</h2>
          <p>کاربرد و بودجه‌تان را بگویید تا تیم پشتیبانی دقیق‌ترین گزینه و نوع فعال‌سازی را معرفی کند.</p>
          <div className="blog-cta-actions">
            <a className="site-button" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
              گفت‌وگو در تلگرام <span aria-hidden="true">↗</span>
            </a>
            <Link className="compare-clear-btn" href={ROUTES.products} prefetch={false}>
              مشاهده کاتالوگ اکانت‌ها
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
