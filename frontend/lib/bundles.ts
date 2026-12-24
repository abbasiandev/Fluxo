import type { Product } from '@/data/products';

interface BundleDefinition {
  id: string;
  title: string;
  subtitle: string;
  productSlugs: [string, string];
  discountPercent: number;
  highlightBadge: string;
}

export interface ResolvedBundle {
  id: string;
  title: string;
  subtitle: string;
  highlightBadge: string;
  discountPercent: number;
  items: [Product, Product];
  originalTotal: number;
  bundlePrice: number;
  savings: number;
  orderProduct: Product;
}

const BUNDLE_DEFINITIONS: BundleDefinition[] = [
  {
    id: 'bundle-developer',
    title: 'پک برنامه‌نویس حرفه‌ای',
    subtitle: 'کدنویسی سریع‌تر در Cursor IDE همراه با دستیار همه‌کاره ChatGPT Plus برای دیباگ و معماری',
    productSlugs: ['cursor-pro', 'chatgpt-plus'],
    discountPercent: 3,
    highlightBadge: 'محبوب‌ترین پک فنی',
  },
  {
    id: 'bundle-creator',
    title: 'پک تولید محتوا و طراحی',
    subtitle: 'سناریو، متن و ایده با ChatGPT کنار ساخت تصویر تبلیغاتی و حرفه‌ای با Leonardo',
    productSlugs: ['chatgpt-plus', 'leonardo-ai-pro'],
    discountPercent: 3,
    highlightBadge: 'بهترین برای تیم‌های محتوا',
  },
  {
    id: 'bundle-video',
    title: 'پک تدوین ویدیو و ریلز',
    subtitle: 'تولید ویدیو سینمایی با هوش مصنوعی + تدوین و زیرنویس سریع برای شبکه‌های اجتماعی',
    productSlugs: ['runway-gen3-pro', 'capcut-pro'],
    discountPercent: 3,
    highlightBadge: 'ویژه تولیدکنندگان ویدیو',
  },
];

function roundToThousand(value: number): number {
  return Math.round(value / 1000) * 1000;
}

export function resolveBundles(liveProducts: Product[]): ResolvedBundle[] {
  const bySlug = new Map(liveProducts.map((item) => [item.slug, item]));

  return BUNDLE_DEFINITIONS.map((def, idx) => {
    const first = bySlug.get(def.productSlugs[0]);
    const second = bySlug.get(def.productSlugs[1]);
    if (!first || !second) return null;

    const originalTotal = first.price + second.price;
    const bundlePrice = roundToThousand(originalTotal * (1 - def.discountPercent / 100));
    const savings = Math.max(0, originalTotal - bundlePrice);

    const orderProduct: Product = {
      id: 9000 + idx,
      name: `${def.title} (${first.nameEn} + ${second.nameEn})`,
      nameEn: `${first.nameEn} + ${second.nameEn}`,
      slug: def.id,
      brandLogoPath: first.brandLogoPath,
      category: 'ai',
      price: bundlePrice,
      originalPrice: originalTotal,
      hasDiscount: true,
      duration: '۱ ماه (هر دو اشتراک همزمان)',
      description: def.subtitle,
      features: [
        `شامل اشتراک کامل ${first.nameEn}`,
        `شامل اشتراک کامل ${second.nameEn}`,
        `${def.discountPercent}٪ تخفیف ترکیبی نسبت به خرید تکی`,
      ],
      specifications: [
        { label: 'نوع اشتراک', value: 'پک ترکیبی ۲ اکانت اصلی / روی ایمیل شخصی یا آماده' },
        { label: 'مدت اعتبار', value: '۳۰ روزه (هر دو سرویس همزمان)' },
        { label: 'گارانتی', value: 'ضمانت بازگشت وجه تا فعال‌سازی هر دو سرویس' },
      ],
      popular: true,
    };

    return {
      id: def.id,
      title: def.title,
      subtitle: def.subtitle,
      highlightBadge: def.highlightBadge,
      discountPercent: def.discountPercent,
      items: [first, second] as [Product, Product],
      originalTotal,
      bundlePrice,
      savings,
      orderProduct,
    };
  }).filter((bundle): bundle is ResolvedBundle => bundle !== null);
}
