import { useEffect, useState, type ReactNode } from 'react';
import { GetStaticProps, GetStaticPaths } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import GlassContainer from '../../components/GlassContainer';
import { NavigationBar, Footer } from '@/components/Layout';
import { DeferredImg } from '@/components/DeferredImg';
import type { BlogPost } from '../../data/blog-posts';
import { BLOG_CATEGORIES, type PostSummary } from '../../data/blog-categories';
import type { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { SITE_URL, TOP_PRODUCT_SLUGS } from '@/lib/constants';
import { fetchPrices } from '@/lib/live-prices';
import { getProductDeliveryMeta } from '@/lib/product-meta';

function pickRelatedProducts(post: BlogPost, catalog: Product[]): Product[] {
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

export const getStaticPaths: GetStaticPaths = async () => {
  const { getUnifiedPosts } = await import('../../data/unified-posts');
  const allPosts = getUnifiedPosts();
  const paths = allPosts.map((post) => ({
    params: { slug: post.slug },
  }));

  return {
    paths,
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps<{
  post: BlogPost;
  relatedPosts: PostSummary[];
  relatedProducts: Product[];
}> = async ({ params }) => {
  const [{ getUnifiedPosts }, { products }] = await Promise.all([
    import('../../data/unified-posts'),
    import('@/data/products'),
  ]);
  const allPosts = getUnifiedPosts();
  const post = allPosts.find((p) => p.slug === params?.slug);

  if (!post) {
    return {
      notFound: true,
    };
  }

  const relatedPosts: PostSummary[] = allPosts
    .filter((p) => p.slug !== post.slug && p.category === post.category)
    .slice(0, 3)
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      coverImage: p.coverImage,
      category: p.category,
      publishedAt: p.publishedAt,
      readTime: p.readTime,
    }));

  const relatedProducts = pickRelatedProducts(post, products);

  return {
    props: {
      post,
      relatedPosts,
      relatedProducts,
    },
  };
};

export default function BlogPostPage({
  post,
  relatedPosts,
  relatedProducts,
}: {
  post: BlogPost;
  relatedPosts: PostSummary[];
  relatedProducts: Product[];
}) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  return (
    <div className="rive-page blog-article-page" dir="rtl">
      <NavigationBar />
      <BlogPostContent
        post={post}
        relatedPosts={relatedPosts}
        initialProducts={relatedProducts}
        formatDate={formatDate}
      />
      <Footer />
    </div>
  );
}

function BlogPostContent({
  post,
  relatedPosts,
  initialProducts,
  formatDate,
}: {
  post: BlogPost;
  relatedPosts: PostSummary[];
  initialProducts: Product[];
  formatDate: (date: string) => string;
}) {
  const relatedProducts = initialProducts;
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const box = document.querySelector('.blog-products-box');
    if (!box || !('IntersectionObserver' in window)) return;
    let active = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      fetchPrices().then(data => { if (active) setPrices(data); });
    }, { rootMargin: '200px' });
    observer.observe(box);
    return () => { active = false; observer.disconnect(); };
  }, [initialProducts]);
  const postUrl = `${SITE_URL}/blog/${post.slug}/`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(postUrl)}&text=${encodeURIComponent(post.title)}`;

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    ...(post.coverImage ? { image: `${SITE_URL}${post.coverImage}` } : {}),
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
        <title>{`${post.title} - راهنمای فلوکسو`}</title>
        <meta name="description" content={post.excerpt} />
        <meta name="keywords" content={post.tags.join(', ')} />
        <meta name="author" content={post.author.name} />
        <link rel="canonical" href={postUrl} key="canonical" />

        <meta property="og:title" content={post.title} key="og:title" />
        <meta property="og:description" content={post.excerpt} key="og:description" />
        <meta property="og:type" content="article" key="og:type" />
        <meta property="og:url" content={postUrl} key="og:url" />
        {post.coverImage && (
          <meta property="og:image" content={`${SITE_URL}${post.coverImage}`} key="og:image" />
        )}
        <meta property="article:published_time" content={post.publishedAt} />
        <meta property="article:author" content={post.author.name} />
        <meta property="article:tag" content={post.tags.join(', ')} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={post.title} />
        <meta name="twitter:description" content={post.excerpt} />
        {post.coverImage && (
          <meta name="twitter:image" content={`${SITE_URL}${post.coverImage}`} />
        )}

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
        <Link href="/blog" prefetch={false}>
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
               {BLOG_CATEGORIES.find(c => c.id === post.category)?.name}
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
          {post.coverImage && (
            <div className="mt-6 rounded-2xl overflow-hidden border border-white/10 aspect-[16/9] bg-black/30">
              <img
                src={asset(post.coverImage)}
                alt={post.title}
                width={1200}
                height={675}
                className="w-full h-full object-cover"
                decoding="async"
                fetchPriority="high"
              />
            </div>
          )}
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
                  <Link key={item.id} href={`/products/${item.slug}`} prefetch={false} className="blog-product-card">
                    <div className="blog-product-top">
                      <DeferredImg src={asset(item.brandLogoPath)} width={38} height={38} alt="" />
                      <span dir="ltr">{item.nameEn}</span>
                    </div>
                    <h3>{item.name}</h3>
                    <span className="blog-product-meta">{meta.activationBadge} · تحویل {meta.deliveryBadge}</span>
                    <div className="blog-product-foot">
                      <strong>{(prices[item.slug] ?? item.price).toLocaleString('fa-IR') + ' تومان'}</strong>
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
                <Link key={relatedPost.slug} href={`/blog/${relatedPost.slug}`} prefetch={false}>
                  <GlassContainer
                    elevation="light"
                    hover
                    className="rounded-2xl overflow-hidden cursor-pointer h-full"
                  >
                    <div className="h-36 relative bg-gradient-to-br from-teal-500/20 to-cyan-500/20 flex items-center justify-center overflow-hidden">
                      {relatedPost.coverImage ? (
                        <DeferredImg
                          src={asset(relatedPost.coverImage)}
                          alt={relatedPost.title}
                          width={400}
                          height={225}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                         <div className="text-sm text-gray-300">{BLOG_CATEGORIES.find(c => c.id === relatedPost.category)?.name || 'راهنما'}</div>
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

function renderInline(text: string): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="text-white font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          dir="ltr"
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-white/10 text-teal-200 text-[0.9em] font-mono border border-white/10"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (href.startsWith('/')) {
        return (
          <Link
            key={idx}
            href={href}
            prefetch={false}
            className="text-teal-300 underline decoration-teal-400/50 underline-offset-4 hover:text-teal-200 transition-colors font-medium"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal-300 underline decoration-teal-400/50 underline-offset-4 hover:text-teal-200 transition-colors font-medium"
        >
          {label}
        </a>
      );
    }
    return part;
  });
}

function isMarkdownTable(block: string): boolean {
  const lines = block
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 3) return false;
  return (
    lines[0].startsWith('|') &&
    lines[0].endsWith('|') &&
    /^\|(?:\s*:?-+:?\s*\|)+$/.test(lines[1])
  );
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function FormattedArticleContent({ content }: { content: string }) {
  if (!content) return null;

  const presentationCopy = content
    .replace(/[📚📰⚖️💡📝🔍📱📷🐦💼🌟✨🛍️⚡💳📞➕👇⚠️⏳✅❌✍️🎓📖🔄✏️🎯📊📧🌐📸🎥📄🎵👥🔐👨‍💼📁]/gu, '');

  // Split out fenced code / prompt blocks BEFORE splitting paragraphs on blank lines
  const segments: Array<{ type: 'code'; lang: string; body: string } | { type: 'text'; body: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(presentationCopy)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', body: presentationCopy.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', lang: match[1] || '', body: match[2].trimEnd() });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < presentationCopy.length) {
    segments.push({ type: 'text', body: presentationCopy.slice(lastIndex) });
  }

  return (
    <div className="space-y-5 text-gray-200 leading-relaxed">
      {segments.map((segment, segIdx) => {
        if (segment.type === 'code') {
          return (
            <div key={`code-${segIdx}`} className="my-5 rounded-2xl border border-teal-500/25 bg-[#070d1a] overflow-hidden">
              {segment.lang && (
                <div className="px-4 py-2 text-xs font-medium text-teal-300 border-b border-white/10 bg-white/5">
                  {segment.lang}
                </div>
              )}
              <pre className="p-4 md:p-5 overflow-x-auto whitespace-pre-wrap leading-7 text-sm text-teal-100 font-sans">
                {segment.body}
              </pre>
            </div>
          );
        }

        const sections = segment.body.split('\n\n');
        return sections.map((section, idx) => {
          const trimmed = section.trim();
          if (!trimmed) return null;
          const key = `t-${segIdx}-${idx}`;

          if (trimmed.startsWith('### ')) {
            return (
              <h3 key={key} className="text-xl md:text-2xl font-bold text-white mt-8 mb-3 border-r-4 border-teal-400 pr-3">
                {renderInline(trimmed.slice(4))}
              </h3>
            );
          }
          if (trimmed.startsWith('## ')) {
            return (
              <h2 key={key} className="text-2xl md:text-3xl font-bold text-white mt-10 mb-4 border-r-4 border-teal-500 pr-3">
                {renderInline(trimmed.slice(3))}
              </h2>
            );
          }
          if (trimmed.startsWith('# ')) {
            return (
              <h2 key={key} className="text-2xl md:text-3xl font-bold text-white mt-8 mb-4">
                {renderInline(trimmed.slice(2))}
              </h2>
            );
          }

          if (isMarkdownTable(trimmed)) {
            const lines = trimmed
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean);
            const headers = parseTableRow(lines[0]);
            const rows = lines.slice(2).map(parseTableRow);
            return (
              <div key={key} className="overflow-x-auto my-6 rounded-2xl border border-white/10 bg-[#090f1d]">
                <table className="w-full text-right border-collapse min-w-[540px]">
                  <thead className="bg-teal-500/15 border-b border-teal-400/25">
                    <tr>
                      {headers.map((header, hIdx) => (
                        <th key={hIdx} className="px-4 py-3 text-sm font-bold text-teal-200 whitespace-nowrap">
                          {renderInline(header)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-white/[0.03]' : ''}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-3 text-sm text-gray-200 border-t border-white/5 leading-7 align-top">
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          const quoteLines = trimmed.split('\n').map((line) => line.trim());
          if (quoteLines.every((line) => line.startsWith('>'))) {
            const bodyLines = quoteLines.map((line) => line.replace(/^>\s?/, ''));
            return (
              <div
                key={key}
                className="bg-teal-500/10 border-r-4 border-teal-400 rounded-xl p-4 md:p-5 my-5 text-gray-100 leading-8"
              >
                {bodyLines.map((line, bIdx) => (
                  <p key={bIdx} className={bIdx > 0 ? 'mt-2' : ''}>
                    {renderInline(line)}
                  </p>
                ))}
              </div>
            );
          }

          if (trimmed.includes('\n- ') || trimmed.startsWith('- ') || /^\d+[.)]\s/.test(trimmed)) {
            const lines = trimmed.split('\n').filter((line) => line.trim());
            const isOrdered = /^\d+[.)]\s/.test(lines[0]);
            return (
              <ul key={key} className="space-y-3 my-4 list-none pr-0">
                {lines.map((line, lIdx) => {
                  const cleanLine = line.replace(/^[-*]\s+|\d+[.)]\s+/, '');
                  return (
                    <li key={lIdx} className="flex items-start gap-3 text-gray-300 text-base leading-8">
                      {isOrdered ? (
                        <span className="min-w-[1.6rem] h-6 px-1.5 rounded-full bg-teal-500/20 text-teal-200 text-xs font-bold flex items-center justify-center mt-1 flex-shrink-0">
                          {(lIdx + 1).toLocaleString('fa-IR')}
                        </span>
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-teal-400 mt-3 flex-shrink-0" />
                      )}
                      <span>{renderInline(cleanLine)}</span>
                    </li>
                  );
                })}
              </ul>
            );
          }

          return (
            <p key={key} className="text-gray-300 text-base md:text-lg leading-8 my-3">
              {renderInline(trimmed)}
            </p>
          );
        });
      })}
    </div>
  );
}
