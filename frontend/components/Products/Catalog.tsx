import { Amount } from '@/components/LivePrices';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { isAiProduct, Product } from '@/data/products';
import { createInquiry } from '@/lib/api';
import { asset } from '@/lib/assets';
import { SUPPORT_HOURS_LABEL, SUPPORT_URL } from '@/lib/constants';
import Product3DCard, { categoryLabels } from './Product3DCard';

type SortOption = 'recommended' | 'price-asc' | 'price-desc';

const MAX_COMPARE = 3;
// Next replaces history.state during popstate. Its entry key survives navigation.
const expandedEntries = new Set<string>();

function getSpecValue(product: Product, label: string, fallback: string): string {
  return product.specifications.find((spec) => spec.label === label)?.value ?? fallback;
}

export default function Catalog({ products, initialLimit }: { products: Product[]; initialLimit?: number }) {
  const [category, setCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'ai' | 'other'>('ai');
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (expandedEntries.has(window.history.state?.key)) setExpanded(true);
  }, []);
  const expandCatalog = () => {
    const key = window.history.state?.key;
    if (key) expandedEntries.add(key);
    setExpanded(true);
  };
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [requestToolName, setRequestToolName] = useState('');
  const [requestContact, setRequestContact] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestDoneCode, setRequestDoneCode] = useState<string | null>(null);
  const [requestError, setRequestError] = useState('');

  const deferredScope = useDeferredValue(scope);
  const deferredCategory = useDeferredValue(category);
  const deferredQuery = useDeferredValue(query);
  const deferredSortBy = useDeferredValue(sortBy);

  const scopedProducts = useMemo(
    () => products.filter((product) => (deferredScope === 'ai' ? isAiProduct(product) : !isAiProduct(product))),
    [products, deferredScope],
  );
  const visibleCategories = Object.entries(categoryLabels).filter(([value]) =>
    scopedProducts.some(
      (product) =>
        product.category === value ||
        Boolean(product.extraCategories?.includes(value as Product['category'])),
    ),
  );
  const matches = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLocaleLowerCase();
    const filtered = scopedProducts.filter(
      (product) =>
        (deferredCategory === 'all' ||
          (deferredCategory === 'popular'
            ? Boolean(product.popular)
            : product.category === deferredCategory ||
              Boolean(product.extraCategories?.includes(deferredCategory as Product['category'])))) &&
        `${product.name} ${product.nameEn} ${product.description}`.toLocaleLowerCase().includes(normalizedQuery),
    );
    if (deferredSortBy === 'price-asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (deferredSortBy === 'price-desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    return filtered;
  }, [scopedProducts, deferredCategory, deferredQuery, deferredSortBy]);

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

  const handleRequestSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setRequestError('');
    const tool = requestToolName.trim();
    const contact = requestContact.trim();
    if (!tool) {
      setRequestError('لطفاً نام ابزار یا سرویس موردنظرتان را بنویسید.');
      return;
    }
    if (!contact) {
      setRequestError('لطفاً شماره موبایل یا آیدی تلگرام خود را وارد کنید.');
      return;
    }
    setRequestBusy(true);
    try {
      const record = await createInquiry({
        kind: 'request_tool',
        product_name: tool,
        customer_phone: contact,
        note: `درخواست تهیه ابزار: ${tool} | راه تماس: ${contact}`,
      });
      setRequestDoneCode(record.tracking_code);
      setRequestToolName('');
      setRequestContact('');
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'ثبت درخواست ناموفق بود. می‌توانید در تلگرام پیام دهید.');
    } finally {
      setRequestBusy(false);
    }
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
        {[
          ['all', scope === 'ai' ? 'همه اکانت‌های AI' : 'همه سرویس‌ها'],
          ...(scope === 'ai' ? [['popular', 'پرفروش‌ها']] : []),
          ...visibleCategories,
        ].map(([value, label]) => (
          <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>
            {label}
          </button>
        ))}
      </div>

      <div className="catalog-grid">
        {(initialLimit && !expanded && category === 'all' && !query.trim()
          ? matches.slice(0, initialLimit)
          : matches
        ).map((product) => (
          <Product3DCard
            key={product.id}
            product={product}
            isCompared={compareIds.includes(product.id)}
            compareDisabled={compareIds.length >= MAX_COMPARE}
            onToggleCompare={toggleCompare}
          />
        ))}
      </div>

      {initialLimit && !expanded && category === 'all' && !query.trim() && matches.length > initialLimit && (
        <div className="guides-more-link" style={{ marginTop: 28 }}>
          <button
            type="button"
            className="site-button"
            onClick={expandCatalog}
          >
            مشاهده همه {matches.length.toLocaleString('fa-IR')} ابزار ({(matches.length - initialLimit).toLocaleString('fa-IR')} مورد دیگر)
          </button>
        </div>
      )}

      {matches.length === 0 && (
        <div className="catalog-empty">
          <p>ابزاری با این مشخصات پیدا نشد.</p>
          <div className="catalog-empty-actions">
            <button type="button" className="site-button" onClick={() => { setCategory('all'); setQuery(''); }}>
              نمایش همه ابزارها
            </button>
            <a href="#request-tool" className="text-link">درخواست تهیه این ابزار ←</a>
          </div>
        </div>
      )}

      <div id="request-tool" className="catalog-request-banner">
        <div className="catalog-request-copy">
          <span className="eyebrow">سفارش ابزار ناموجود</span>
          <h3>ابزار موردنظرتان در لیست نیست؟</h3>
          <p>نامش را بفرستید تا با نرخ شفاف روز دلار قیمت‌گذاری و برای شما تهیه کنیم.</p>
        </div>
        {requestDoneCode ? (
          <div className="catalog-request-success" role="status">
            <strong>درخواست شما ثبت شد ✓</strong>
            <span>کد پیگیری: <b dir="ltr">{requestDoneCode}</b></span>
            <p>در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) با شما تماس می‌گیریم.</p>
            <button type="button" className="compare-clear-btn" onClick={() => setRequestDoneCode(null)}>ثبت درخواست دیگر</button>
          </div>
        ) : (
          <form className="catalog-request-form" onSubmit={handleRequestSubmit}>
            <input
              type="text"
              placeholder="نام ابزار یا سایت (مثلاً Midjourney)"
              aria-label="نام ابزار یا سایت"
              value={requestToolName}
              onChange={(event) => setRequestToolName(event.target.value)}
            />
            <input
              type="text"
              placeholder="شماره موبایل یا آیدی تلگرام"
              aria-label="شماره موبایل یا آیدی تلگرام"
              value={requestContact}
              onChange={(event) => setRequestContact(event.target.value)}
            />
            <button type="submit" className="site-button" disabled={requestBusy}>
              {requestBusy ? 'در حال ثبت...' : 'ارسال درخواست'}
            </button>
            {requestError && <p className="catalog-request-error">{requestError}</p>}
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="catalog-request-tg">
              یا ارسال مستقیم در تلگرام ↗
            </a>
          </form>
        )}
      </div>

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
                        <Amount value={product.price} slug={product.slug} /> تومان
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
                          prefetch={false}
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
