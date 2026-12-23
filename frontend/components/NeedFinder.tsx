import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Product } from '@/data/products';
import { asset } from '@/lib/assets';

interface NeedOption {
  id: string;
  label: string;
  subtitle: string;
  picks: {
    slug: string;
    role: string;
  }[];
}

const NEED_OPTIONS: NeedOption[] = [
  {
    id: 'writing',
    label: 'نوشتن و تحقیق',
    subtitle: 'گفت‌وگو، نگارش، خلاصه‌سازی PDF و پژوهش سریع',
    picks: [
      { slug: 'chatgpt-plus', role: 'همه‌کاره و محبوب' },
      { slug: 'claude-pro', role: 'دقیق‌ترین برای متن طولانی' },
      { slug: 'gemini-advanced', role: 'اقتصادی و متصل به گوگل' },
    ],
  },
  {
    id: 'coding',
    label: 'برنامه‌نویسی',
    subtitle: 'تکمیل کد، دیباگ، ریفکتور و ساخت سریع‌تر محصول',
    picks: [
      { slug: 'cursor-pro', role: 'بهترین IDE هوش مصنوعی' },
      { slug: 'claude-pro', role: 'بهترین تحلیل کد و معماری' },
      { slug: 'microsoft-copilot-pro', role: 'هماهنگ با اکوسیستم مایکروسافت' },
    ],
  },
  {
    id: 'design',
    label: 'طراحی و تصویر',
    subtitle: 'ساخت تصویر تبلیغاتی، لوگو، رندر و ادیت حرفه‌ای',
    picks: [
      { slug: 'leonardo-ai-pro', role: 'کنترل کامل سبک و رندر' },
      { slug: 'canva-pro', role: 'سریع‌ترین برای گرافیک و شبکه‌های اجتماعی' },
      { slug: 'freepik-premium', role: 'بانک فایل لایه‌باز و ابزار AI' },
    ],
  },
  {
    id: 'video',
    label: 'ویدیو و محتوا',
    subtitle: 'تولید ویدیو از متن، تدوین هوشمند و زیرنویس خودکار',
    picks: [
      { slug: 'runway-gen3-pro', role: 'استاندارد تولید ویدیو سینمایی' },
      { slug: 'capcut-pro', role: 'محبوب‌ترین برای ریلز و تیک‌تاک' },
      { slug: 'kling-ai-pro', role: 'اقتصادی با خروجی باکیفیت' },
    ],
  },
  {
    id: 'audio-language',
    label: 'موسیقی و زبان',
    subtitle: 'ساخت آهنگ با AI، استریم موسیقی و یادگیری زبان',
    picks: [
      { slug: 'suno-ai-pro', role: 'ساخت آهنگ کامل از متن' },
      { slug: 'spotify-premium', role: 'موسیقی بدون تبلیغ و آفلاین' },
      { slug: 'duolingo-super', role: 'یادگیری پیوسته زبان با تمرین' },
    ],
  },
];

export default function NeedFinder({ products }: { products: Product[] }) {
  const [selectedNeedId, setSelectedNeedId] = useState<string>(NEED_OPTIONS[0].id);

  const selectedNeed = useMemo(
    () => NEED_OPTIONS.find((item) => item.id === selectedNeedId) ?? NEED_OPTIONS[0],
    [selectedNeedId],
  );

  const recommended = useMemo(
    () =>
      selectedNeed.picks
        .map((pick) => {
          const product = products.find((item) => item.slug === pick.slug);
          return product ? { product, role: pick.role } : null;
        })
        .filter((entry): entry is { product: Product; role: string } => entry !== null),
    [products, selectedNeed],
  );

  return (
    <section id="need-finder" className="need-finder-section site-container" aria-labelledby="need-finder-title">
      <div className="need-finder-header">
        <span className="eyebrow">۰۱ · انتخاب سریع در ۳۰ ثانیه</span>
        <h2 id="need-finder-title">
          برای چه کاری دنبال اکانت <span className="accent-text">هوش مصنوعی</span> هستید؟
        </h2>
        <p>هدفتان را انتخاب کنید تا ۳ گزینه برتر را با قیمت شفاف و ویژگی‌های کلیدی کنار هم ببینید.</p>
      </div>

      <div className="need-finder-goals" role="group" aria-label="انتخاب هدف استفاده">
        {NEED_OPTIONS.map((option) => {
          const active = option.id === selectedNeed.id;
          return (
            <button
              key={option.id}
              type="button"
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

      <div className="need-finder-grid" aria-live="polite">
        {recommended.map(({ product, role }) => (
          <article key={product.id} className="need-pick-card">
            <div className="need-pick-top">
              <div className="catalog-logo">
                <img src={asset(product.brandLogoPath)} width="44" height="44" alt="" loading="lazy" />
              </div>
              <span className="need-role-badge">{role}</span>
            </div>
            <div className="need-pick-body">
              <span className="catalog-english" dir="ltr">{product.nameEn}</span>
              <h3>{product.name}</h3>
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
                  {product.price.toLocaleString('fa-IR')} <span>تومان</span>
                </strong>
              </div>
              <Link href={`/products/${product.slug}`} className="site-button need-pick-cta">
                مشاهده و انتخاب <span aria-hidden="true">←</span>
              </Link>
            </div>
          </article>
        ))}
      </div>

      <div className="need-finder-more">
        <a href="#products" className="text-link">
          مقایسه همه اکانت‌ها در کاتالوگ <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
  );
}
