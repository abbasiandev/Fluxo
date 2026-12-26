import { Amount } from '@/components/LivePrices';
import React, { useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { DeferredImg } from '@/components/DeferredImg';
import { getProductDeliveryMeta } from '@/lib/product-meta';

export const categoryLabels: Record<Product['category'], string> = {
  ai: 'هوش مصنوعی',
  design: 'طراحی',
  devTools: 'برنامه‌نویسی',
  music: 'موسیقی',
  media: 'فیلم و سریال',
  productivity: 'بهره‌وری',
};

interface Product3DCardProps {
  product: Product;
  onPurchase?: (product: Product) => void;
  isCompared?: boolean;
  compareDisabled?: boolean;
  onToggleCompare?: (product: Product) => void;
}

export function Product3DCard({
  product,
  onPurchase,
  isCompared = false,
  compareDisabled = false,
  onToggleCompare,
}: Product3DCardProps) {
  const router = useRouter();
  const deliveryMeta = getProductDeliveryMeta(product);
  const prefetchProduct = useCallback(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || /2g|3g/.test(connection?.effectiveType || '')) return;
    router.prefetch(`/products/${product.slug}`).catch(() => undefined);
  }, [router, product.slug]);

  const content = (
    <>
      <div className="catalog-card-top">
        <div className="catalog-logo">
          <DeferredImg src={asset(product.brandLogoPath)} width={48} height={48} alt="" />
        </div>
        <span className="catalog-category">{categoryLabels[product.category]}</span>
        {product.popular && <span className="catalog-popular">پرفروش</span>}
        {product.hasDiscount && <span className="catalog-discount">تخفیف</span>}
      </div>
      <div className="catalog-card-body">
        <span className="catalog-english" dir="ltr">{product.nameEn}</span>
        <h3>{product.name}</h3>
        <p>{product.description}</p>
        <div className="catalog-card-meta">
          <span>{deliveryMeta.activationBadge}</span>
          <span>{deliveryMeta.deliveryBadge}</span>
        </div>
      </div>
      <div className="catalog-card-price">
        <small>دسترسی {product.duration}</small>
        <strong><Amount value={product.price} slug={product.slug} /> <span>تومان</span></strong>
      </div>
      <div className="catalog-card-bottom">
        <span>مشاهده مشخصات</span>
        <span className="catalog-action">بررسی و انتخاب <span aria-hidden="true">↖</span></span>
      </div>
    </>
  );

  return (
    <article className={`catalog-card ${isCompared ? 'is-compared' : ''}`}>
      <Link
        className="catalog-card-link"
        href={`/products/${product.slug}`}
        prefetch={false}
        onPointerEnter={event => { if (event.pointerType === 'mouse') prefetchProduct(); }}
        onFocus={prefetchProduct}
      >
        {content}
      </Link>
      {(onToggleCompare || onPurchase) && (
        <div className="catalog-card-controls">
          {onToggleCompare && (
            <button
              type="button"
              className={`compare-toggle-btn ${isCompared ? 'is-active' : ''}`}
              aria-pressed={isCompared}
              disabled={!isCompared && compareDisabled}
              onClick={() => onToggleCompare(product)}
            >
              {isCompared ? 'در لیست مقایسه ✓' : '+ افزودن به مقایسه'}
            </button>
          )}
          {onPurchase && (
            <button className="site-button" type="button" onClick={() => onPurchase(product)}>
              خرید {product.nameEn}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default React.memo(Product3DCard);
