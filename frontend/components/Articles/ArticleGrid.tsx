import React, { useState } from 'react';
import { ArticleCard } from './ArticleCard';
import { articles, Article } from '@/data/articles';

interface ArticleGridProps {
  showFilters?: boolean;
  limit?: number;
}

/**
 * Article Grid Component
 * Displays articles with optional category filtering and homepage limit.
 */
export const ArticleGrid: React.FC<ArticleGridProps> = ({ showFilters = true, limit }) => {
  const [selectedCategory, setSelectedCategory] = useState<Article['category'] | 'all'>('all');

  const filteredArticles = selectedCategory === 'all'
    ? articles
    : articles.filter((article) => article.category === selectedCategory);
  const visibleArticles = typeof limit === 'number' ? filteredArticles.slice(0, limit) : filteredArticles;

  const categories: Array<{ value: Article['category'] | 'all'; label: string }> = [
    { value: 'all', label: 'همه' },
    { value: 'guide', label: 'راهنما' },
    { value: 'tutorial', label: 'آموزش' },
    { value: 'news', label: 'اخبار' },
    { value: 'comparison', label: 'مقایسه' },
  ];

  return (
    <>
      <div className="article-grid-container">
        {showFilters && (
          <div className="filters-container">
            <div className="category-filters" role="group" aria-label="دسته‌بندی مقالات">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.value}
                  aria-pressed={selectedCategory === category.value}
                  onClick={() => setSelectedCategory(category.value)}
                  className={`category-button ${selectedCategory === category.value ? 'active' : ''}`}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="article-grid" id="article-grid">
          {visibleArticles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>

        {visibleArticles.length === 0 && (
          <div className="empty-state">
            <p>مقاله‌ای در این دسته‌بندی یافت نشد</p>
          </div>
        )}
      </div>

      <style jsx>{`
        .article-grid-container {
          width: 100%;
        }

        .filters-container {
          margin-bottom: 32px;
          display: flex;
          justify-content: center;
        }

        .category-filters {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          padding: 6px;
          background: var(--site-surface, #111);
          border: 1px solid var(--site-line, #292929);
          border-radius: 99px;
        }

        .category-button {
          padding: 10px 20px;
          background: transparent;
          border: none;
          border-radius: 99px;
          font-family: var(--site-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--site-muted, #b0b0b8);
          cursor: pointer;
          transition: background 0.2s, color 0.2s;
        }

        .category-button:hover {
          background: var(--site-raised, #191919);
          color: var(--site-ink, #f5f5f7);
        }

        .category-button.active {
          background: var(--site-accent, #f4d548);
          color: #171713;
          font-weight: 700;
        }

        .article-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 22px;
          width: 100%;
        }

        .empty-state {
          text-align: center;
          padding: 60px 20px;
          color: var(--site-muted, #b0b0b8);
        }

        @media (max-width: 1024px) {
          .article-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
          }
        }

        @media (max-width: 768px) {
          .article-grid {
            grid-template-columns: 1fr;
            gap: 16px;
          }

          .category-filters {
            width: 100%;
            justify-content: flex-start;
            overflow-x: auto;
            border-radius: 16px;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: none;
          }

          .category-filters::-webkit-scrollbar {
            display: none;
          }
        }
      `}</style>
    </>
  );
};
