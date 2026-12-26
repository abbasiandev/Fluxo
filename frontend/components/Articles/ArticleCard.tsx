import React from 'react';
import Link from 'next/link';
import { Article } from '@/data/articles';
import { asset } from '@/lib/assets';
import { DeferredImg } from '@/components/DeferredImg';

export type ArticlePreview = Pick<
  Article,
  'id' | 'slug' | 'title' | 'excerpt' | 'imagePath' | 'readTime' | 'publishDate'
> & {
  category: Article['category'] | string;
};

interface ArticleCardProps {
  article: ArticlePreview;
  headingAs?: 'h2' | 'h3';
  eagerAfterLoad?: boolean;
}

/**
 * Article Card Component
 * Canonical Fluxo flat bordered card with 16/9 cover and `--site-*` tokens.
 */
export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  headingAs = 'h3',
  eagerAfterLoad = false,
}) => {
  const imageSource = article.imagePath ? asset(article.imagePath) : '';
  const Heading = headingAs;
  const categoryLabel = getCategoryLabel(article.category);

  return (
    <>
      <Link href={`/blog/${article.slug}`} prefetch={false} className="article-card-link">
        <article className="article-card">
          <div className="article-image-container">
            {imageSource ? (
              <DeferredImg
                src={imageSource}
                alt={article.title}
                width={640}
                height={360}
                eagerAfterLoad={eagerAfterLoad}
                className="article-image"
              />
            ) : (
              <div className="article-image-fallback">{categoryLabel}</div>
            )}

            <span className="category-badge">{categoryLabel}</span>
          </div>

          <div className="article-content">
            <Heading className="article-title">{article.title}</Heading>
            <p className="article-excerpt">{article.excerpt}</p>

            <div className="article-meta">
              <span className="read-time">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8 4v4l3 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                {article.readTime} دقیقه مطالعه
              </span>
              <span className="publish-date">{formatDate(article.publishDate)}</span>
            </div>
          </div>
        </article>
      </Link>

      <style jsx>{`
        .article-card {
          display: flex;
          flex-direction: column;
          width: 100%;
          background: var(--site-surface, #111);
          border: 1px solid var(--site-line, #292929);
          border-radius: 20px;
          overflow: hidden;
          cursor: pointer;
          transition: transform 0.22s ease, border-color 0.22s ease;
          height: 100%;
        }

        .article-card:hover {
          transform: translateY(-4px);
          border-color: var(--site-accent-text, #f4d548);
        }

        .article-image-container {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          overflow: hidden;
          background: var(--site-raised, #191919);
        }

        .article-image-container :global(.article-image) {
          width: 100%;
          height: 100%;
          display: block;
          object-fit: cover;
          transition: transform 0.35s ease;
        }

        .article-image-fallback {
          width: 100%;
          height: 100%;
          display: grid;
          place-items: center;
          color: var(--site-accent-text, #f4d548);
          font-size: 14px;
          font-weight: 700;
        }

        .article-card:hover .article-image-container :global(.article-image) {
          transform: scale(1.04);
        }

        .category-badge {
          position: absolute;
          top: 12px;
          right: 12px;
          padding: 6px 12px;
          background: rgba(5, 5, 5, 0.78);
          color: #f5f5f7;
          font-size: 11px;
          font-weight: 600;
          font-family: var(--site-body);
          border-radius: 99px;
          z-index: 2;
        }

        .article-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 20px;
          flex: 1;
        }

        .article-title {
          font-family: var(--site-body);
          font-size: 17px;
          font-weight: 700;
          color: var(--site-ink, #f5f5f7);
          line-height: 1.55;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .article-excerpt {
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted, #b0b0b8);
          line-height: 1.9;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .article-meta {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: auto;
          padding-top: 12px;
          border-top: 1px solid var(--site-line, #292929);
          font-size: 12px;
          color: var(--site-muted, #b0b0b8);
          font-family: var(--site-body);
        }

        .read-time {
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .read-time svg {
          color: var(--site-accent-text, #f4d548);
        }

        @media (max-width: 768px) {
          .article-title {
            font-size: 16px;
          }

          .article-content {
            padding: 16px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .article-card:hover,
          .article-card:hover .article-image-container :global(.article-image) {
            transform: none;
          }
        }
      `}</style>
    </>
  );
};

const getCategoryLabel = (category: string): string => {
  const labels: Record<string, string> = {
    guide: 'راهنما',
    guides: 'راهنما',
    tutorial: 'آموزش',
    tips: 'ترفند و آموزش',
    news: 'اخبار',
    comparison: 'مقایسه',
  };
  return labels[category] || category;
};

const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
};

export default ArticleCard;
