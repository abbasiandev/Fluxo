import type { GetStaticProps } from 'next';
import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import GlassContainer from '../components/GlassContainer';
import { NavigationBar, Footer } from '@/components/Layout';
import { DeferredImg } from '@/components/DeferredImg';
import { SITE_URL, SUPPORT_URL } from '@/lib/constants';
import { asset } from '@/lib/assets';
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
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  return (
    <div className="rive-page blog-page" dir="rtl">
      <NavigationBar />
      <main id="main-content" tabIndex={-1}>
        <BlogContent
          filteredPosts={filteredPosts}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          formatDate={formatDate}
        />
      </main>
      <Footer />
    </div>
  );
}

function BlogContent({
  filteredPosts,
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  formatDate,
}: {
  filteredPosts: PostSummary[];
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  formatDate: (date: string) => string;
}) {
  return (
    <>
      <Head>
        <title>راهنمای انتخاب اکانت هوش مصنوعی | فلوکسو</title>
        <meta name="description" content="راهنماها و مقایسه‌های فلوکسو برای انتخاب سریع‌تر اکانت هوش مصنوعی مناسب کار شما." />
        <meta name="keywords" content="بلاگ هوش مصنوعی, راهنمای ChatGPT, آموزش AI, مقایسه هوش مصنوعی, راهنمای Cursor, نکات AI" />
        <link rel="canonical" href={`${SITE_URL}/blog`} />
        <meta property="og:title" content="راهنمای انتخاب اکانت هوش مصنوعی | فلوکسو" />
        <meta property="og:description" content="راهنماها و مقایسه‌های فلوکسو برای انتخاب سریع‌تر اکانت هوش مصنوعی مناسب کار شما." />
        <meta property="og:url" content={`${SITE_URL}/blog`} />
        <meta property="og:type" content="website" />
      </Head>
      <div className="blog-page-content site-container">
        <div className="relative py-8 pb-32">
          <div className="mb-12 text-center">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              راهنمای انتخاب فلوکسو
            </h1>
            <p className="text-gray-300 text-lg max-w-2xl mx-auto">
              قبل از خرید، تفاوت ابزارها و کاربرد هر اکانت را سریع‌تر بفهمید.
            </p>
          </div>

          <GlassContainer elevation="light" className="rounded-2xl p-4 mb-8 max-w-2xl mx-auto">
            <div className="relative">
              <label htmlFor="blog-search" className="sr-only">جستجو در مقالات</label>
              <input
                id="blog-search"
                type="text"
                placeholder="جستجو در مقالات..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-6 py-3 pr-12 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-500/50 transition-all"
              />
              <svg className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </GlassContainer>

          <div className="mb-10">
            <div className="flex flex-wrap gap-3 justify-center">
              <button
                type="button"
                aria-pressed={selectedCategory === 'all'}
                onClick={() => setSelectedCategory('all')}
                className={`px-6 py-3 rounded-xl font-medium transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-teal-500 text-white shadow-lg shadow-teal-500/30'
                    : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                }`}
              >
                همه مقالات
              </button>
              {BLOG_CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  aria-pressed={selectedCategory === cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-6 py-3 rounded-xl font-medium transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-teal-500 text-white shadow-lg shadow-teal-500/30'
                      : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {filteredPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPosts.map((post, index) => (
                <Link key={post.slug} href={`/blog/${post.slug}`} prefetch={false}>
                  <GlassContainer
                    elevation="light"
                    hover
                    className="rounded-2xl overflow-hidden cursor-pointer h-full flex flex-col"
                  >
                    <div className="h-48 relative overflow-hidden bg-gradient-to-br from-teal-500/15 to-cyan-500/15">
                      {post.coverImage ? (
                        <DeferredImg
                          src={asset(post.coverImage)}
                          alt={post.title}
                          width={640}
                          height={360}
                          eagerAfterLoad={index < 3}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm font-semibold text-teal-200">
                          {BLOG_CATEGORIES.find((c) => c.id === post.category)?.name || 'راهنما'}
                        </div>
                      )}
                    </div>

                    <div className="p-6 flex-1 flex flex-col">
                      <div className="mb-3">
                        <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-teal-500/20 text-teal-300 border border-teal-500/30">
                          {BLOG_CATEGORIES.find((c) => c.id === post.category)?.name}
                        </span>
                      </div>
                      <h2 className="text-xl font-bold text-white mb-3 line-clamp-2">
                        {post.title}
                      </h2>
                      <p className="text-gray-300 text-sm mb-4 line-clamp-3 flex-1">
                        {post.excerpt}
                      </p>
                      <div className="flex items-center justify-between text-xs text-gray-400 pt-4 border-t border-white/5">
                        <div className="flex items-center gap-4">
                          <span className="flex items-center gap-1">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            {post.readTime} دقیقه مطالعه
                          </span>
                        </div>
                        <span>{formatDate(post.publishedAt)}</span>
                      </div>
                    </div>
                  </GlassContainer>
                </Link>
              ))}
            </div>
          ) : (
            <GlassContainer elevation="light" className="rounded-2xl p-12 text-center">
              <div className="text-6xl mb-4" aria-hidden="true">⌕</div>
              <h2 className="text-2xl font-bold text-white mb-2">نتیجه‌ای یافت نشد</h2>
              <p className="text-gray-400">لطفاً کلمات کلیدی دیگری را امتحان کنید</p>
            </GlassContainer>
          )}

          <GlassContainer elevation="medium" className="rounded-3xl p-8 md:p-12 mt-16 text-center">
            <div className="max-w-2xl mx-auto">
              <div className="text-5xl mb-4" aria-hidden="true">↗</div>
              <h2 className="text-3xl font-bold text-white mb-4">
                پرسش بیشتری دارید؟
              </h2>
              <p className="text-gray-300 mb-8">
                برای راهنمایی درباره انتخاب اکانت، مستقیماً با پشتیبانی تلگرام گفت‌وگو کنید.
              </p>
              <a className="site-button" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
                گفت‌وگو در تلگرام <span aria-hidden="true">↗</span>
              </a>
            </div>
          </GlassContainer>
        </div>
      </div>
    </>
  );
}
