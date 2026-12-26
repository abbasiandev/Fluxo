import { Amount } from '@/components/LivePrices';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { DeferredImg } from '@/components/DeferredImg';
import { getProductDeliveryMeta } from '@/lib/product-meta';

type BudgetFilter = 'all' | 'under-4m' | '4m-to-7m' | 'over-7m';

interface NeedOption {
  id: string;
  label: string;
  subtitle: string;
  fallbackSlugs: string[];
  picks: {
    slug: string;
    role: string;
  }[];
}

const BUDGET_OPTIONS: { id: BudgetFilter; label: string }[] = [
  { id: 'all', label: 'همه بودجه‌ها' },
  { id: 'under-4m', label: 'اقتصادی (زیر ۴ میلیون)' },
  { id: '4m-to-7m', label: 'حرفه‌ای (۴ تا ۷ میلیون)' },
  { id: 'over-7m', label: 'پلن‌های پیشرفته (+۷ میلیون)' },
];

const NEED_OPTIONS: NeedOption[] = [
  {
    id: 'writing',
    label: 'نوشتن و تحقیق',
    subtitle: 'گفت‌وگو، نگارش، خلاصه‌سازی PDF و پژوهش سریع',
    fallbackSlugs: ['kimi-ai-pro', 'quillbot-premium', 'grammarly-premium', 'ginger-software-premium', 'microsoft-copilot-pro'],
    picks: [
      { slug: 'chatgpt-plus', role: 'اختصاصی رسمی ($۲۰) · همه‌کاره' },
      { slug: 'grok-ai', role: 'اختصاصی SuperGrok · متصل به وب زنده' },
      { slug: 'monica-ai-pro', role: 'اقتصادی · دسترسی همزمان به چند مدل AI' },
    ],
  },
  {
    id: 'coding',
    label: 'برنامه‌نویسی',
    subtitle: 'تکمیل کد، دیباگ، ریفکتور و ساخت سریع‌تر محصول',
    fallbackSlugs: ['kimi-ai-pro', 'sololearn-pro', 'grok-ai'],
    picks: [
      { slug: 'cursor-pro', role: 'اختصاصی رسمی ($۲۰) · بهترین IDE هوشمند' },
      { slug: 'chatgpt-plus', role: 'تحلیل کد، دیباگ و طراحی معماری' },
      { slug: 'google-colab-pro', role: 'اقتصادی · GPU ابری برای پایتون و AI' },
    ],
  },
  {
    id: 'design',
    label: 'طراحی و تصویر',
    subtitle: 'ساخت تصویر تبلیغاتی، لوگو، رندر و ادیت حرفه‌ای',
    fallbackSlugs: ['fotor-pro', 'davinci-ai-art', 'remini-pro-ai', 'adobe-lightroom', 'picsart-gold', 'procreate-digital-art', 'vecteezy-pro'],
    picks: [
      { slug: 'leonardo-ai-pro', role: 'پلن Apprentice · کنترل کامل سبک و رندر' },
      { slug: 'canva-pro', role: 'اختصاصی رسمی فردی (غیراشتراکی)' },
      { slug: 'freepik-premium', role: 'بانک فایل لایه‌باز و ابزار AI' },
    ],
  },
  {
    id: 'video',
    label: 'ویدیو و محتوا',
    subtitle: 'تولید ویدیو از متن، تدوین هوشمند و زیرنویس خودکار',
    fallbackSlugs: ['higgsfield-ai-cinema', 'captions-ai-pro', 'inshot-pro', 'inmelo-vip', 'reface-ai-pro'],
    picks: [
      { slug: 'runway-gen3-pro', role: 'پلن Standard · تولید ویدیو سینمایی' },
      { slug: 'capcut-pro', role: 'اختصاصی رسمی · محبوب برای ریلز' },
      { slug: 'kling-ai-pro', role: 'حرفه‌ای · خروجی سینمایی باکیفیت بالا' },
    ],
  },
  {
    id: 'audio-language',
    label: 'موسیقی و زبان',
    subtitle: 'ساخت آهنگ با AI، استریم موسیقی و یادگیری زبان',
    fallbackSlugs: ['soundful-ai-music', 'apple-music', 'youtube-music-premium', 'soundcloud-go-plus', 'epidemic-sound', 'talkpal-ai-premium', 'learna-ai-tutor', 'reallife-english', 'busuu-premium-plus', 'drops-language-learning', 'yousician-premium-plus', 'ultimate-guitar-pro'],
    picks: [
      { slug: 'suno-ai-pro', role: 'اقتصادی · ساخت آهنگ کامل از متن' },
      { slug: 'spotify-premium', role: 'اختصاصی ریجن آمریکا · بدون تبلیغ' },
      { slug: 'duolingo-super', role: 'پلن Super · یادگیری بدون تبلیغ' },
    ],
  },
];

function matchesBudget(price: number, budget: BudgetFilter): boolean {
  if (budget === 'under-4m') return price < 4_000_000;
  if (budget === '4m-to-7m') return price >= 4_000_000 && price <= 7_000_000;
  if (budget === 'over-7m') return price > 7_000_000;
  return true;
}

function getSpecValue(product: Product, label: string, fallback: string): string {
  return product.specifications.find((spec) => spec.label === label)?.value ?? fallback;
}

export default function NeedFinder({ products }: { products: Product[] }) {
  const [selectedNeedId, setSelectedNeedId] = useState<string>(NEED_OPTIONS[0].id);
  const [budget, setBudget] = useState<BudgetFilter>('all');
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    const w = window as Window & {
      __FLUXO_HYDRATED__?: boolean;
      __FLUXO_PENDING_NEED__?: string;
      __FLUXO_PENDING_BUDGET__?: BudgetFilter;
    };
    w.__FLUXO_HYDRATED__ = true;
    if (w.__FLUXO_PENDING_NEED__) {
      const pendingNeed = w.__FLUXO_PENDING_NEED__;
      delete w.__FLUXO_PENDING_NEED__;
      if (NEED_OPTIONS.some((item) => item.id === pendingNeed)) {
        setSelectedNeedId(pendingNeed);
      }
    }
    if (w.__FLUXO_PENDING_BUDGET__) {
      const pendingBudget = w.__FLUXO_PENDING_BUDGET__;
      delete w.__FLUXO_PENDING_BUDGET__;
      if (BUDGET_OPTIONS.some((item) => item.id === pendingBudget)) {
        setBudget(pendingBudget);
      }
    }
  }, []);

  const selectedNeed = useMemo(
    () => NEED_OPTIONS.find((item) => item.id === selectedNeedId) ?? NEED_OPTIONS[0],
    [selectedNeedId],
  );

  const recommended = useMemo(() => {
    const curated = selectedNeed.picks
      .map((pick) => {
        const product = products.find((item) => item.slug === pick.slug);
        return product ? { product, role: pick.role } : null;
      })
      .filter((entry): entry is { product: Product; role: string } => entry !== null);

    if (budget === 'all') return curated;

    const matchingCurated = curated.filter((entry) => matchesBudget(entry.product.price, budget));
    const usedIds = new Set(matchingCurated.map((entry) => entry.product.id));

    if (matchingCurated.length < 3) {
      const extras = selectedNeed.fallbackSlugs
        .map((slug) => products.find((item) => item.slug === slug))
        .filter(
          (item): item is Product =>
            item !== undefined && !usedIds.has(item.id) && matchesBudget(item.price, budget),
        )
        .slice(0, 3 - matchingCurated.length)
        .map((product) => ({ product, role: 'متناسب با بودجه انتخابی' }));
      return [...matchingCurated, ...extras];
    }

    return matchingCurated;
  }, [products, selectedNeed, budget]);

  useEffect(() => {
    if (!compareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCompareOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [compareOpen]);

  return (
    <section id="need-finder" className="need-finder-section site-container" aria-labelledby="need-finder-title">
      <div className="need-finder-header">
        <span className="eyebrow">۰۱ · انتخاب سریع در ۳۰ ثانیه</span>
        <h2 id="need-finder-title">
          برای چه کاری دنبال اکانت <span className="accent-text">هوش مصنوعی</span> هستید؟
        </h2>
        <p>هدفتان و در صورت نیاز بودجه‌تان را انتخاب کنید تا دقیق‌ترین گزینه‌ها را کنار هم ببینید.</p>
      </div>

      <div className="need-finder-goals" role="group" aria-label="انتخاب هدف استفاده">
        {NEED_OPTIONS.map((option) => {
          const active = option.id === selectedNeed.id;
          return (
            <button
              key={option.id}
              type="button"
              data-need-id={option.id}
              className={`need-goal-btn ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              onClick={() => setSelectedNeedId(option.id)}
            >
              <strong>{option.label}</strong>
              <span>{option.subtitle}</span>
            </button>
          );
        })}
      </div>

      <div className="need-budget-bar" role="group" aria-label="فیلتر بودجه">
        <span className="need-budget-label">فیلتر بودجه:</span>
        {BUDGET_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            data-budget-id={option.id}
            className={`need-budget-pill ${budget === option.id ? 'is-active' : ''}`}
            aria-pressed={budget === option.id}
            onClick={() => setBudget(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {recommended.length > 0 ? (
        <div className="need-finder-grid" aria-live="polite">
          {recommended.map(({ product, role }, index) => {
            const meta = getProductDeliveryMeta(product);
            return (
              <article key={product.id} className={`need-pick-card ${index === 0 ? 'is-top-pick' : ''}`}>
                {index === 0 && <span className="need-top-pick-badge">پیشنهاد اول فلوکسو</span>}
                <div className="need-pick-top">
                  <div className="catalog-logo">
                    <DeferredImg src={asset(product.brandLogoPath)} width={44} height={44} alt="" />
                  </div>
                  <span className="need-role-badge">{role}</span>
                </div>
                <div className="need-pick-body">
                  <span className="catalog-english" dir="ltr">{product.nameEn}</span>
                  <h3>{product.name}</h3>
                  <span className="need-card-activation">{meta.activationBadge} · {meta.deliveryBadge}</span>
                  <ul className="need-pick-features">
                    {product.features.slice(0, 2).map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                </div>
                <div className="need-pick-footer">
                  <div className="need-pick-price">
                    <small>{product.duration}</small>
                    <strong>
                      <Amount value={product.price} slug={product.slug} /> <span>تومان</span>
                    </strong>
                  </div>
                  <Link href={`/products/${product.slug}`} prefetch={false} className="site-button need-pick-cta">
                    مشاهده و انتخاب <span aria-hidden="true">←</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="catalog-empty">
          <p>در این بازه بودجه برای «{selectedNeed.label}» گزینه‌ای ثبت نشده است.</p>
          <button type="button" className="site-button" onClick={() => setBudget('all')}>
            نمایش همه بودجه‌ها
          </button>
        </div>
      )}

      <div className="need-finder-more need-finder-actions">
        {recommended.length >= 2 && (
          <button
            type="button"
            className="need-compare-btn"
            onClick={() => setCompareOpen(true)}
          >
            مقایسه این {recommended.length.toLocaleString('fa-IR')} گزینه کنار هم ⇄
          </button>
        )}
        <Link href="/products" prefetch={false} className="site-button">
          مشاهده همه {products.length.toLocaleString('fa-IR')} اکانت در کاتالوگ <span aria-hidden="true">←</span>
        </Link>
      </div>

      {compareOpen && recommended.length >= 2 && (
        <div
          className="compare-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="need-compare-title"
          onClick={() => setCompareOpen(false)}
        >
          <div className="compare-modal" onClick={(event) => event.stopPropagation()}>
            <div className="compare-modal-header">
              <h3 id="need-compare-title">مقایسه سریع گزینه‌های {selectedNeed.label}</h3>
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
                    {recommended.map(({ product }) => (
                      <th key={product.id} scope="col">
                        <div className="compare-col-head">
                          <DeferredImg src={asset(product.brandLogoPath)} width={36} height={36} alt="" />
                          <span dir="ltr">{product.nameEn}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">قیمت روز</th>
                    {recommended.map(({ product }) => (
                      <td key={product.id} className="compare-price-cell">
                        <Amount value={product.price} slug={product.slug} /> تومان
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">نقش پیشنهادی</th>
                    {recommended.map(({ product, role }) => (
                      <td key={product.id}>{role}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">نوع فعال‌سازی</th>
                    {recommended.map(({ product }) => (
                      <td key={product.id}>{getSpecValue(product, 'نوع اشتراک', 'اکانت اصلی و قابل تمدید')}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">گارانتی</th>
                    {recommended.map(({ product }) => (
                      <td key={product.id}>{getSpecValue(product, 'گارانتی', 'ضمانت بازگشت وجه تا فعال‌سازی')}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">ویژگی‌های کلیدی</th>
                    {recommended.map(({ product }) => (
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
                    {recommended.map(({ product }) => (
                      <td key={product.id}>
                        <Link
                          href={`/products/${product.slug}`}
                          prefetch={false}
                          className="site-button compare-select-link"
                          onClick={() => setCompareOpen(false)}
                        >
                          مشاهده و سفارش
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
    </section>
  );
}
