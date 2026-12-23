import type { Product } from '@/data/products';

export const TOP_VARIANT_SLUGS = new Set([
  'chatgpt-plus',
  'claude-pro',
  'gemini-advanced',
  'cursor-pro',
  'leonardo-ai-pro',
  'suno-ai-pro',
  'canva-pro',
  'capcut-pro',
  'spotify-premium',
  'youtube-premium',
]);

export interface PlanVariant {
  id: '1m' | '3m' | '6m';
  label: string;
  durationLabel: string;
  months: number;
  discountPercent: number;
  price: number;
  monthlyPrice: number;
  savings: number;
  badge?: string;
}

function roundToThousand(value: number): number {
  return Math.round(value / 1000) * 1000;
}

export function getPlanVariants(product: Product): PlanVariant[] {
  if (!TOP_VARIANT_SLUGS.has(product.slug)) {
    return [];
  }

  const base = product.price;
  const threeMonthBase = base * 3;
  const threeMonthPrice = roundToThousand(threeMonthBase * 0.98);
  const sixMonthBase = base * 6;
  const sixMonthPrice = roundToThousand(sixMonthBase * 0.97);

  return [
    {
      id: '1m',
      label: '۱ ماهه (استاندارد)',
      durationLabel: '۱ ماه (قابل تمدید)',
      months: 1,
      discountPercent: 0,
      price: base,
      monthlyPrice: base,
      savings: 0,
      badge: 'محبوب‌ترین',
    },
    {
      id: '3m',
      label: '۳ ماهه (ثبات نرخ دلار)',
      durationLabel: '۳ ماه (تضمین قیمت)',
      months: 3,
      discountPercent: 2,
      price: threeMonthPrice,
      monthlyPrice: roundToThousand(threeMonthPrice / 3),
      savings: Math.max(0, threeMonthBase - threeMonthPrice),
      badge: '۲٪ صرفه‌جویی',
    },
    {
      id: '6m',
      label: '۶ ماهه (حرفه‌ای)',
      durationLabel: '۶ ماه (تضمین قیمت)',
      months: 6,
      discountPercent: 3,
      price: sixMonthPrice,
      monthlyPrice: roundToThousand(sixMonthPrice / 6),
      savings: Math.max(0, sixMonthBase - sixMonthPrice),
      badge: '۳٪ صرفه‌جویی',
    },
  ];
}
