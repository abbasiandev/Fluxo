import { useEffect, useState, type ReactNode } from 'react';
import { GetStaticProps, GetStaticPaths } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { ArticleCard } from '@/components/Articles/ArticleCard';
import { DeferredImg } from '@/components/DeferredImg';
import type { BlogPost } from '../../data/blog-posts';
import { BLOG_CATEGORIES, type PostSummary } from '../../data/blog-categories';
import type { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { BUSINESS_PROFILE, SITE_URL, TOP_PRODUCT_SLUGS } from '@/lib/constants';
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
    <div className="rive-page" dir="rtl">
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
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        fetchPrices().then((data) => {
          if (active) setPrices(data);
        });
      },
      { rootMargin: '200px' },
    );
    observer.observe(box);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [initialProducts]);

  const postUrl = `${SITE_URL}/blog/${post.slug}/`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(postUrl)}&text=${encodeURIComponent(post.title)}`;
  const categoryName = BLOG_CATEGORIES.find((c) => c.id === post.category)?.name || 'راهنما';

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    ...(post.coverImage ? { image: `${SITE_URL}${post.coverImage}` } : {}),
    datePublished: post.publishedAt,
    author: { '@type': 'Organization', name: post.author.name },
    publisher: { '@type': 'Organization', name: `${BUSINESS_PROFILE.brandNameFa} | ${BUSINESS_PROFILE.brandNameEn}`, url: SITE_URL },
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
    navigator.clipboard
      ?.writeText(postUrl)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  return (
    <>
      <Head>
        <title>{`${post.title} - راهنمای ${BUSINESS_PROFILE.brandNameFa}`}</title>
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

      <main id="main-content" tabIndex={-1} className="blog-article-main site-container">
        <div className="blog-article-container">
          <div className="blog-article-back">
            <Link href="/blog" prefetch={false} className="back-button">
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
              <span>بازگشت به راهنمای انتخاب</span>
            </Link>
          </div>

          <header className="blog-article-header">
            <span className="blog-article-cat">{categoryName}</span>
            <h1 className="blog-article-title">{post.title}</h1>

            <div className="blog-article-meta">
              <div className="blog-article-author">
                <div className="blog-author-avatar" aria-hidden="true">
                  {post.author.name.charAt(0)}
                </div>
                <span>{post.author.name}</span>
              </div>
              <span className="blog-article-meta-item">
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {formatDate(post.publishedAt)}
              </span>
              <span className="blog-article-meta-item">
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
                </svg>
                {post.readTime} دقیقه مطالعه
              </span>
            </div>

            {post.tags.length > 0 && (
              <div className="blog-article-tags">
                {post.tags.map((tag) => (
                  <span key={tag} className="blog-article-tag">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {post.coverImage && (
              <div className="blog-article-cover">
                <img
                  src={asset(post.coverImage)}
                  alt={post.title}
                  width={1200}
                  height={675}
                  decoding="async"
                  fetchPriority="high"
                />
              </div>
            )}
          </header>

          <article className="blog-article-body">
            <FormattedArticleContent content={post.content} />
          </article>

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
                      <span className="blog-product-meta">{meta.activationBadge} · {meta.deliveryBadge}</span>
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

          {relatedPosts.length > 0 && (
            <section className="blog-related-section" aria-labelledby="related-posts-title">
              <h2 id="related-posts-title">مقالات مرتبط</h2>
              <div className="home-article-grid">
                {relatedPosts.map((relatedPost, idx) => (
                  <ArticleCard
                    key={relatedPost.slug}
                    article={{
                      id: idx + 1,
                      slug: relatedPost.slug,
                      title: relatedPost.title,
                      excerpt: relatedPost.excerpt,
                      category: relatedPost.category,
                      imagePath: relatedPost.coverImage,
                      readTime: relatedPost.readTime,
                      publishDate: relatedPost.publishedAt,
                    }}
                  />
                ))}
              </div>
            </section>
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
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} dir="ltr" className="blog-prose-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (href.startsWith('/')) {
        return (
          <Link key={idx} href={href} prefetch={false} className="blog-prose-link">
            {label}
          </Link>
        );
      }
      return (
        <a key={idx} href={href} target="_blank" rel="noopener noreferrer" className="blog-prose-link">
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

  const presentationCopy = content.replace(
    /[📚📰⚖️💡📝🔍📱📷🐦💼🌟✨🛍️⚡💳📞➕👇⚠️⏳✅❌✍️🎓📖🔄✏️🎯📊📧🌐📸🎥📄🎵👥🔐👨‍💼📁]/gu,
    '',
  );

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
    <div className="blog-prose">
      {segments.map((segment, segIdx) => {
        if (segment.type === 'code') {
          return (
            <div key={`code-${segIdx}`} className="blog-code-block">
              {segment.lang && <div className="blog-code-lang">{segment.lang}</div>}
              <pre>{segment.body}</pre>
            </div>
          );
        }

        const sections = segment.body.split('\n\n');
        return sections.map((section, idx) => {
          const trimmed = section.trim();
          if (!trimmed) return null;
          const key = `t-${segIdx}-${idx}`;

          if (trimmed.startsWith('### ')) {
            return <h3 key={key}>{renderInline(trimmed.slice(4))}</h3>;
          }
          if (trimmed.startsWith('## ')) {
            return <h2 key={key}>{renderInline(trimmed.slice(3))}</h2>;
          }
          if (trimmed.startsWith('# ')) {
            return <h2 key={key}>{renderInline(trimmed.slice(2))}</h2>;
          }

          if (isMarkdownTable(trimmed)) {
            const lines = trimmed
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean);
            const headers = parseTableRow(lines[0]);
            const rows = lines.slice(2).map(parseTableRow);
            return (
              <div key={key} className="blog-table-wrap">
                <table className="blog-table">
                  <thead>
                    <tr>
                      {headers.map((header, hIdx) => (
                        <th key={hIdx}>{renderInline(header)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx}>{renderInline(cell)}</td>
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
              <blockquote key={key} className="blog-quote">
                {bodyLines.map((line, bIdx) => (
                  <p key={bIdx}>{renderInline(line)}</p>
                ))}
              </blockquote>
            );
          }

          if (trimmed.includes('\n- ') || trimmed.startsWith('- ') || /^\d+[.)]\s/.test(trimmed)) {
            const lines = trimmed.split('\n').filter((line) => line.trim());
            const isOrdered = /^\d+[.)]\s/.test(lines[0]);
            return (
              <ul key={key} className="blog-list">
                {lines.map((line, lIdx) => {
                  const cleanLine = line.replace(/^[-*]\s+|\d+[.)]\s+/, '');
                  return (
                    <li key={lIdx}>
                      {isOrdered ? (
                        <span className="blog-list-num">{(lIdx + 1).toLocaleString('fa-IR')}</span>
                      ) : (
                        <span className="blog-list-bullet" aria-hidden="true" />
                      )}
                      <span>{renderInline(cleanLine)}</span>
                    </li>
                  );
                })}
              </ul>
            );
          }

          return <p key={key}>{renderInline(trimmed)}</p>;
        });
      })}
    </div>
  );
}
