import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Article } from '@/data/articles';
import { asset } from '@/lib/assets';

export type ArticlePreview = Pick<
  Article,
  'id' | 'slug' | 'title' | 'excerpt' | 'category' | 'imagePath' | 'readTime' | 'publishDate'
>;

interface ArticleCardProps {
  article: ArticlePreview;
}

/**
 * Article Card Component
 * Displays article preview with real image and metadata
 */
export const ArticleCard: React.FC<ArticleCardProps> = ({ article }) => {
  const imageSource = asset(article.imagePath);

  return (
    <>
      <Link href={`/blog/${article.slug}`} className="article-card-link">
        <div className="article-card">
          {/* Article Image */}
          <div className="article-image-container">
            {imageSource.startsWith('data:') ? (
              <img src={imageSource} alt={article.title} className="article-image" loading="lazy" decoding="async" />
            ) : (
              <Image
                src={imageSource}
                alt={article.title}
                fill
                loading="lazy"
                className="article-image"
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
              />
            )}
            
            {/* Category Badge */}
            <span className="category-badge">
              {getCategoryLabel(article.category)}
            </span>
          </div>

          {/* Article Content */}
          <div className="article-content">
            <h3 className="article-title">{article.title}</h3>
            <p className="article-excerpt">{article.excerpt}</p>
            
            <div className="article-meta">
              <span className="read-time">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5"/>
                  <path d="M8 4v4l3 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                {article.readTime} دقیقه مطالعه
              </span>
              <span className="publish-date">
                {formatDate(article.publishDate)}
              </span>
            </div>
          </div>
        </div>
      </Link>

      <style jsx>{`
        .article-card {
          display: flex;
          flex-direction: column;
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

        .article-card:hover .article-image-container :global(.article-image) {
          transform: scale(1.04);
        }

        .category-badge {
          position: absolute;
          top: 12px;
          right: 12px;
          padding: 6px 12px;
          background: rgba(5, 5, 5, 0.78);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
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
      `}</style>
    </>
  );
};

/**
 * Get category label in Persian
 */
const getCategoryLabel = (category: Article['category']): string => {
  const labels: Record<Article['category'], string> = {
    guide: 'راهنما',
    tutorial: 'آموزش',
    news: 'اخبار',
    comparison: 'مقایسه',
  };
  return labels[category] || category;
};

/**
 * Format date to Persian
 */
const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
};

export default ArticleCard;
