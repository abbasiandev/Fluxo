import type { Product } from '@/data/products';
import { DELIVERY_MODE_LABEL } from '@/lib/constants';

export interface ProductDeliveryMeta {
  activationBadge: 'روی ایمیل شخصی' | 'اکانت آماده';
  deliveryBadge: string;
  needsVpn: boolean;
  vpnNote: string;
}

const NON_VPN_SLUGS = new Set([
  'apple-music',
  'apple-id',
  'apple-one',
  'apple-tv-plus',
  'telegram-premium',
  'google-drive-unlimited',
  'microsoft-365',
  'canva-pro',
  'duolingo-super',
  'spotify-premium',
  'youtube-premium',
  'youtube-music',
  'netflix',
  'crunchyroll',
  'disney-plus',
  'mega-pro',
  'inshot-pro',
  'picsart-gold',
  'lightroom-mobile',
  'meitu-vip',
  'chess-com',
  'lumosity',
  'busuu-premium',
  'sololearn-pro',
  'brilliant',
  'ultimate-guitar',
  'soundcloud-go-plus',
  'epidemic-sound',
]);

export function getProductDeliveryMeta(product: Product): ProductDeliveryMeta {
  const typeSpec = product.specifications.find((spec) => spec.label === 'نوع اشتراک')?.value ?? '';
  const isPersonalEmail = typeSpec.includes('ایمیل') || typeSpec.includes('شخصی');
  const needsVpn = !NON_VPN_SLUGS.has(product.slug);

  return {
    activationBadge: isPersonalEmail ? 'روی ایمیل شخصی' : 'اکانت آماده',
    deliveryBadge: DELIVERY_MODE_LABEL,
    needsVpn,
    vpnNote: needsVpn
      ? 'برای استفاده پایدار از این سرویس بین‌المللی نیاز به آی‌پی غیرایرانی (ثابت و مطمئن) دارید.'
      : 'در اکثر اپراتورها بدون نیاز به تنظیمات خاص یا با کمترین محدودیت در دسترس است.',
  };
}
