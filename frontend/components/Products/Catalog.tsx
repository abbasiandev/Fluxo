import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { isAiProduct, Product } from '@/data/products';
import { asset } from '@/lib/assets';
import Product3DCard, { categoryLabels } from './Product3DCard';

type SortOption = 'recommended' | 'price-asc' | 'price-desc';

const MAX_COMPARE = 3;

function getSpecValue(product: Product, label: string, fallback: string): string {
  return product.specifications.find((spec) => spec.label === label)?.value ?? fallback;
}

export default function Catalog({ products }: { products: Product[] }) {
  const [category, setCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'ai' | 'other'>('ai');
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const scopedProducts = useMemo(
    () => products.filter((product) => (scope === 'ai' ? isAiProduct(product) : !isAiProduct(product))),
    [products, scope],
  );
  const visibleCategories = Object.entries(categoryLabels).filter(([value]) =>
    scopedProducts.some((product) => product.category === value),
  );
  const matches = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = scopedProducts.filter(
      (product) =>
        (category === 'all' || product.category === category) &&
        `${product.name} ${product.nameEn} ${product.description}`.toLocaleLowerCase().includes(normalizedQuery),
    );
    if (sortBy === 'price-asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    return filtered;
  }, [scopedProducts, category, query, sortBy]);

  const comparedProducts = useMemo(
    () =>
      compareIds
        .map((id) => products.find((product) => product.id === id))
        .filter((product): product is Product => Boolean(product)),
    [compareIds, products],
  );

  useEffect(() => {
    if (!compareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCompareOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [compareOpen]);

  const changeScope = (nextScope: 'ai' | 'other') => {
    setScope(nextScope);
    setCategory('all');
  };

  const toggleCompare = (product: Product) => {
    setCompareIds((current) => {
      if (current.includes(product.id)) {
        return current.filter((id) => id !== product.id);
      }
      if (current.length >= MAX_COMPARE) return current;
      return [...current, product.id];
    });
  };

  return (
    <>
      <div className="catalog-heading-compact">
        <span className="eyebrow">۰۲ · کاتالوگ و مقایسه</span>
        <h2>همه اکانت‌ها با قیمت شفاف</h2>
        <p>جست‌وجو کنید، بر اساس قیمت مرتب کنید و تا ۳ اکانت را کنار هم مقایسه کنید.</p>
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-search">
          <label className="sr-only" htmlFor="catalog-search">جستجوی ابزارهای هوش مصنوعی</label>
          <input
            id="catalog-search"
            type="search"
            placeholder="ابزار موردنظرتان را پیدا کنید…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m16 16 4 4" />
          </svg>
        </div>

        <div className="catalog-toolbar-meta">
          <label className="catalog-sort">
            <span className="sr-only">مرتب‌سازی</span>
            <select
              aria-label="مرتب‌سازی بر اساس"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
            >
              <option value="recommended">پیشنهادی</option>
              <option value="price-asc">ارزان‌ترین</option>
              <option value="price-desc">گران‌ترین</option>
            </select>
          </label>
          <span className="catalog-count" role="status">{matches.length.toLocaleString('fa-IR')} اکانت برای بررسی</span>
        </div>
      </div>

      <div className="catalog-scope" role="group" aria-label="نوع سرویس">
        <button type="button" aria-pressed={scope === 'ai'} onClick={() => changeScope('ai')}>اکانت‌های هوش مصنوعی</button>
        <button type="button" aria-pressed={scope === 'other'} onClick={() => changeScope('other')}>سایر سرویس‌های دیجیتال</button>
      </div>

      <div className="catalog-filters" role="group" aria-label="دسته‌بندی محصولات">
        {[['all', scope === 'ai' ? 'همه اکانت‌های AI' : 'همه سرویس‌ها'], ...visibleCategories].map(([value, label]) => (
          <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="catalog-grid">
        {matches.map((product) => (
          <Product3DCard
            key={product.id}
            product={product}
            isCompared={compareIds.includes(product.id)}
            compareDisabled={compareIds.length >= MAX_COMPARE}
            onToggleCompare={toggleCompare}
          />
        ))}
      </div>

      {matches.length === 0 && (
        <div className="catalog-empty">
          <p>ابزاری با این مشخصات پیدا نشد.</p>
          <button type="button" className="site-button" onClick={() => { setCategory('all'); setQuery(''); }}>
            نمایش همه ابزارها
          </button>
        </div>
      )}

      {comparedProducts.length > 0 && (
        <div className="compare-tray" role="region" aria-label="نوار مقایسه اکانت‌ها">
          <div className="compare-tray-items">
            {comparedProducts.map((product) => (
              <span key={product.id} className="compare-chip">
                <span dir="ltr">{product.nameEn}</span>
                <button
                  type="button"
                  aria-label={`حذف ${product.nameEn} از مقایسه`}
                  onClick={() => toggleCompare(product)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="compare-tray-actions">
            <button
              type="button"
              className="compare-clear-btn"
              onClick={() => { setCompareIds([]); setCompareOpen(false); }}
            >
              پاک کردن
            </button>
            <button
              type="button"
              className="site-button compare-open-btn"
              disabled={comparedProducts.length < 2}
              onClick={() => setCompareOpen(true)}
            >
              مقایسه کنار هم ({comparedProducts.length.toLocaleString('fa-IR')})
            </button>
          </div>
        </div>
      )}

      {compareOpen && comparedProducts.length >= 2 && (
        <div
          className="compare-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-modal-title"
          onClick={() => setCompareOpen(false)}
        >
          <div className="compare-modal" onClick={(event) => event.stopPropagation()}>
            <div className="compare-modal-header">
              <h3 id="compare-modal-title">مقایسه کنار هم اکانت‌ها</h3>
              <button
                type="button"
                className="compare-close-btn"
                aria-label="بستن مقایسه"
                onClick={() => setCompareOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="compare-table-scroll">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th scope="col">معیار</th>
                    {comparedProducts.map((product) => (
                      <th key={product.id} scope="col">
                        <div className="compare-col-head">
                          <img src={asset(product.brandLogoPath)} width="36" height="36" alt="" />
                          <span dir="ltr">{product.nameEn}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">قیمت (تومان)</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id} className="compare-price-cell">
                        {product.price.toLocaleString('fa-IR')} تومان
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">مدت اشتراک</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id}>{product.duration}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">نوع فعال‌سازی</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id}>{getSpecValue(product, 'نوع اشتراک', 'اکانت اصلی و قابل تمدید')}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">گارانتی</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id}>{getSpecValue(product, 'گارانتی', 'ضمانت فعال‌سازی و پشتیبانی در طول دوره')}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">ویژگی‌های کلیدی</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id}>
                        <ul className="compare-feature-list">
                          {product.features.slice(0, 3).map((feature) => (
                            <li key={feature}>{feature}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">انتخاب</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id}>
                        <Link
                          href={`/products/${product.slug}`}
                          className="site-button compare-select-link"
                          onClick={() => setCompareOpen(false)}
                        >
                          انتخاب این اکانت
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
