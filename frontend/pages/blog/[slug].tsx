import { useEffect, useMemo, useState } from 'react';
import { GetStaticProps, GetStaticPaths } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import GlassContainer from '../../components/GlassContainer';
import { NavigationBar, Footer } from '@/components/Layout';
import { blogCategories, type BlogPost } from '../../data/blog-posts';
import { getUnifiedPosts } from '../../data/unified-posts';
import { products, Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { SITE_URL, TOP_PRODUCT_SLUGS } from '@/lib/constants';
import { loadLiveCatalog } from '@/lib/live-prices';
import { getProductDeliveryMeta } from '@/lib/product-meta';
export const getStaticPaths: GetStaticPaths = async () => {
  const allPosts = getUnifiedPosts();
  const paths = allPosts.map((post) => ({
    params: { slug: post.slug },
  }));

  return {
    paths,
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const allPosts = getUnifiedPosts();
  const post = allPosts.find((p) => p.slug === params?.slug);

  if (!post) {
    return {
      notFound: true,
    };
  }

  return {
    props: {
      post,
    },
  };
};

export default function BlogPost({ post: initialPost }: { post: BlogPost }) {
  const post = initialPost;
  const relatedPosts = getUnifiedPosts()
    .filter(p => p.slug !== post.slug && p.category === post.category)
    .slice(0, 3);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(date);
  };

  return <div className="rive-page blog-article-page" dir="rtl">
    <NavigationBar />
      <BlogPostContent post={post} relatedPosts={relatedPosts} formatDate={formatDate} />
    <Footer />
  </div>;
}

function resolveRelatedProducts(post: BlogPost, catalog: Product[]): Product[] {
  const bySlug = new Map(catalog.map((item) => [item.slug, item]));
  const picked: Product[] = [];
  const seen = new Set<number>();

  const push = (item?: Product) => {
    if (!item || seen.has(item.id) || picked.length >= 3) return;
    seen.add(item.id);
    picked.push(item);
  };

  (post.productSlugs ?? []).forEach((slug) => push(bySlug.get(slug)));

  if (picked.length < 3) {
    const haystack = `${post.title} ${(post.tags ?? []).join(' ')}`.toLocaleLowerCase();
    catalog.forEach((item) => {
      const baseName = item.nameEn.toLocaleLowerCase().split(' ')[0];
      if (baseName.length >= 3 && haystack.includes(baseName)) {
        push(item);
      }
    });
  }

  if (picked.length === 0) {
    TOP_PRODUCT_SLUGS.slice(0, 3).forEach((slug) => push(bySlug.get(slug)));
  }

  return picked;
}

function BlogPostContent({
  post,
  relatedPosts,
  formatDate,
}: {
  post: BlogPost;
  relatedPosts: BlogPost[];
  formatDate: (date: string) => string;
}) {
  const [liveCatalog, setLiveCatalog] = useState<Product[]>(products);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadLiveCatalog(products).then(setLiveCatalog).catch(() => undefined);
  }, []);

  const relatedProducts = useMemo(() => resolveRelatedProducts(post, liveCatalog), [post, liveCatalog]);
  const postUrl = `${SITE_URL}/blog/${post.slug}/`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(postUrl)}&text=${encodeURIComponent(post.title)}`;

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    author: { '@type': 'Organization', name: post.author.name },
    publisher: { '@type': 'Organization', name: 'فلوکسو | Fluxo', url: SITE_URL },
    mainEntityOfPage: postUrl,
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'خانه', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'راهنمای انتخاب', item: `${SITE_URL}/blog/` },
      { '@type': 'ListItem', position: 3, name: post.title, item: postUrl },
    ],
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(postUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };

  return (
    <>
      <Head>
        <title>{post.title} - راهنمای فلوکسو</title>
        <meta name="description" content={post.excerpt} />
        <meta name="keywords" content={post.tags.join(', ')} />
        <meta name="author" content={post.author.name} />
        <link rel="canonical" href={postUrl} key="canonical" />

        <meta property="og:title" content={post.title} key="og:title" />
        <meta property="og:description" content={post.excerpt} key="og:description" />
        <meta property="og:type" content="article" key="og:type" />
        <meta property="og:url" content={postUrl} key="og:url" />
        <meta property="article:published_time" content={post.publishedAt} />
        <meta property="article:author" content={post.author.name} />
        <meta property="article:tag" content={post.tags.join(', ')} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={post.title} />
        <meta name="twitter:description" content={post.excerpt} />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
        />
      </Head>
      <main id="main-content" tabIndex={-1} className="blog-article-content site-container">
      <div className="relative py-8 pb-32 max-w-4xl">
        {/* Back Button */}
        <Link href="/blog">
          <button className="glass-light hover:glass-hover rounded-xl px-4 py-2 mb-6 flex items-center gap-2 text-gray-300 hover:text-white transition-all">
            <svg className="w-5 h-5 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            بازگشت به بلاگ
          </button>
        </Link>

        {/* Article Header */}
        <GlassContainer elevation="light" className="rounded-3xl p-8 md:p-12 mb-8 animate-fade-up">
          {/* Category Badge */}
          <div className="mb-4">
            <span className="inline-block px-4 py-2 rounded-full text-sm font-medium bg-teal-500/20 text-teal-300 border border-teal-500/30">
               {blogCategories.find(c => c.id === post.category)?.name}
            </span>
          </div>

          {/* Title */}
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-6">
            {post.title}
          </h1>

          {/* Meta Info */}
          <div className="flex flex-wrap items-center gap-6 text-sm text-gray-400 pb-6 border-b border-white/10">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 to-cyan-400 flex items-center justify-center text-white font-bold">
                {post.author.name.charAt(0)}
              </div>
              <span className="text-white">{post.author.name}</span>
            </div>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {formatDate(post.publishedAt)}
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {post.readTime} دقیقه مطالعه
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
               زمان مطالعه: {post.readTime} دقیقه
            </span>
          </div>
          {/* Tags */}
          <div className="mt-6 flex flex-wrap gap-2">
            {post.tags.map(tag => (
              <span
                key={tag}
                className="px-3 py-1 rounded-lg text-xs bg-white/5 text-gray-300 border border-white/10"
              >
                #{tag}
              </span>
            ))}
          </div>
        </GlassContainer>

        {/* Article Content */}
        <GlassContainer elevation="light" className="rounded-3xl p-8 md:p-12 mb-8 animate-fade-up stagger-1">
          <FormattedArticleContent content={post.content} />
        </GlassContainer>

        {/* Live Related Products Conversion Widget */}
        {relatedProducts.length > 0 && (
          <section className="blog-products-box" aria-labelledby="blog-products-title">
            <div className="blog-products-head">
              <span className="eyebrow">قیمت روز و سفارش سریع</span>
              <h2 id="blog-products-title">اکانت‌های مرتبط با این راهنما</h2>
            </div>
            <div className="blog-products-grid">
              {relatedProducts.map((item) => {
                const meta = getProductDeliveryMeta(item);
                return (
                  <Link key={item.id} href={`/products/${item.slug}`} className="blog-product-card">
                    <div className="blog-product-top">
                      <img src={asset(item.brandLogoPath)} width="38" height="38" alt="" loading="lazy" />
                      <span dir="ltr">{item.nameEn}</span>
                    </div>
                    <h3>{item.name}</h3>
                    <span className="blog-product-meta">{meta.activationBadge} · تحویل {meta.deliveryBadge}</span>
                    <div className="blog-product-foot">
                      <strong>{item.price.toLocaleString('fa-IR')} تومان</strong>
                      <span>بررسی و سفارش ←</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Share Section */}
        <div className="blog-share-bar">
          <span>اشتراک‌گذاری این راهنما:</span>
          <div className="blog-share-actions">
            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="blog-share-btn"
            >
              ارسال در تلگرام ↗
            </a>
            <button type="button" className="blog-share-btn" onClick={handleCopyLink}>
              {copied ? 'لینک کپی شد ✓' : 'کپی لینک مقاله'}
            </button>
          </div>
        </div>

        {/* Related Posts */}
        {relatedPosts.length > 0 && (
          <div className="animate-fade-up stagger-3">
            <h2 className="text-2xl font-bold text-white mb-6">مقالات مرتبط</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedPosts.map((relatedPost) => (
                <Link key={relatedPost.slug} href={`/blog/${relatedPost.slug}`}>
                  <GlassContainer
                    elevation="light"
                    hover
                    className="rounded-2xl overflow-hidden cursor-pointer h-full"
                  >
                    <div className="h-36 relative bg-gradient-to-br from-teal-500/20 to-cyan-500/20 flex items-center justify-center overflow-hidden">
                      {relatedPost.coverImage ? (
                        <img
                          src={asset(relatedPost.coverImage)}
                          alt={relatedPost.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                         <div className="text-sm text-gray-300">{blogCategories.find(c => c.id === relatedPost.category)?.name || 'راهنما'}</div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="text-white font-bold mb-2 line-clamp-2 text-sm">
                        {relatedPost.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {relatedPost.readTime} دقیقه
                        </span>
                      </div>
                    </div>
                  </GlassContainer>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
      </main>
    </>
  );
}

function FormattedArticleContent({ content }: { content: string }) {
  if (!content) return null;

  const presentationCopy = content
    .replace(/[📚📰⚖️💡📝🔍📱📷🐦💼🌟✨🛍️⚡💳📞➕👇⚠️⏳✅❌✍️🎓📖🔄✏️🎯📊📧🌐📸🎥📄🎵👥🔐👨‍💼📁]/gu, '')
    .replace(/[ \t]{2,}/g, ' ');
  const sections = presentationCopy.split('\n\n');
  return (
    <div className="space-y-5 text-gray-200 leading-relaxed">
      {sections.map((section, idx) => {
        const trimmed = section.trim();
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-xl md:text-2xl font-bold text-white mt-8 mb-3 border-r-4 border-teal-400 pr-3">
              {trimmed.replace('### ', '')}
            </h3>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={idx} className="text-2xl md:text-3xl font-bold text-white mt-10 mb-4 border-r-4 border-teal-500 pr-3">
              {trimmed.replace('## ', '')}
            </h2>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={idx} className="text-2xl md:text-3xl font-bold text-white mt-8 mb-4">
              {trimmed.replace('# ', '')}
            </h2>
          );
        }
        if (trimmed.includes('\n- ') || trimmed.startsWith('- ') || /^\d+[.)]\s/.test(trimmed)) {
          const lines = trimmed.split('\n');
          return (
            <ul key={idx} className="space-y-3 my-4 list-none pr-0">
              {lines.map((line, lIdx) => {
                const cleanLine = line.replace(/^[-*]\s+|\d+[.)]\s+/, '');
                const parts = cleanLine.split(/(\*\*.*?\*\*)/g);
                return (
                  <li key={lIdx} className="flex items-start gap-3 text-gray-300 text-base leading-7">
                    <span className="w-2 h-2 rounded-full bg-teal-400 mt-2.5 flex-shrink-0" />
                    <span>
                      {parts.map((part, pIdx) => {
                        if (part.startsWith('**') && part.endsWith('**')) {
                          return <strong key={pIdx} className="text-white font-semibold">{part.slice(2, -2)}</strong>;
                        }
                        return part;
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
          );
        }

        const parts = trimmed.split(/(\*\*.*?\*\*)/g);
        return (
          <p key={idx} className="text-gray-300 text-base md:text-lg leading-8 my-3">
            {parts.map((part, pIdx) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={pIdx} className="text-white font-semibold">{part.slice(2, -2)}</strong>;
              }
              return part;
            })}
          </p>
        );
      })}
    </div>
  );
}
