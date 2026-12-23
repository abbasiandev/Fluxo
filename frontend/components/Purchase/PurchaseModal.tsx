import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Product } from '@/data/products';
import { PhoneAuth } from '@/components/Auth/PhoneAuth';
import { asset } from '@/lib/assets';
import { SUPPORT_URL } from '@/lib/constants';
import { useAuth } from '@/context/AuthContext';

interface PurchaseModalProps {
  product: Product;
  onClose: () => void;
}

type OrderTab = 'telegram' | 'account';

/**
 * Frictionless Order Modal:
 * - Primary path: Instant pre-filled Telegram order (zero dead-ends).
 * - Secondary path: Optional phone login for account tracking.
 */
export const PurchaseModal: React.FC<PurchaseModalProps> = ({ product, onClose }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<OrderTab>('telegram');
  const [registeredPhone, setRegisteredPhone] = useState(user?.phone_number || '');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activationSpec =
    product.specifications.find((spec) => spec.label === 'نوع اشتراک')?.value ||
    'اکانت اصلی / روی ایمیل شخصی یا آماده';
  const warrantySpec =
    product.specifications.find((spec) => spec.label === 'گارانتی')?.value ||
    'ضمانت فعال‌سازی و پشتیبانی در طول دوره';

  const orderMessage = `سلام، قصد خرید اشتراک «${product.name}» (${product.nameEn}) به مدت ${product.duration} با مبلغ ${product.price.toLocaleString('fa-IR')} تومان از فلوکسو را دارم.${registeredPhone ? `\nشماره پیگیری: ${registeredPhone}` : ''}`;
  const telegramOrderUrl = `${SUPPORT_URL}?text=${encodeURIComponent(orderMessage)}`;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="order-modal-title" onClick={onClose}>
      <div className="modal-container order-modal" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="close-button" onClick={onClose} aria-label="بستن">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>

        <div className="modal-header">
          <div className="product-info-small">
            <div className="order-logo-wrap">
              <Image
                src={asset(product.brandLogoPath)}
                alt=""
                width={44}
                height={44}
                className="product-icon-small"
              />
            </div>
            <div>
              <h3 id="order-modal-title" className="product-name">{product.name}</h3>
              <p className="product-price">
                {product.price.toLocaleString('fa-IR')} تومان · {product.duration}
              </p>
            </div>
          </div>
        </div>

        <div className="order-tabs" role="tablist" aria-label="روش ثبت سفارش">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'telegram'}
            className={`order-tab-btn ${activeTab === 'telegram' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('telegram')}
          >
            سفارش فوری در تلگرام
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'account'}
            className={`order-tab-btn ${activeTab === 'account' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('account')}
          >
            ثبت شماره برای پیگیری
          </button>
        </div>

        <div className="modal-content">
          {activeTab === 'telegram' ? (
            <div className="order-summary-pane">
              <div className="payment-summary">
                <div className="summary-row">
                  <span>نوع فعال‌سازی</span>
                  <span>{activationSpec}</span>
                </div>
                <div className="summary-row">
                  <span>مدت اعتبار</span>
                  <span>{product.duration}</span>
                </div>
                <div className="summary-row">
                  <span>ضمانت</span>
                  <span>{warrantySpec}</span>
                </div>
                <div className="summary-row total">
                  <span>مبلغ نهایی</span>
                  <span>{product.price.toLocaleString('fa-IR')} تومان</span>
                </div>
              </div>

              {registeredPhone && (
                <p className="order-phone-badge">
                  شماره پیگیری ثبت‌شده: <span dir="ltr">{registeredPhone}</span>
                </p>
              )}

              <a
                href={telegramOrderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pay-button order-telegram-cta"
              >
                ثبت سفارش فوری در تلگرام <span aria-hidden="true">↗</span>
              </a>

              <p className="security-note">
                با زدن دکمه بالا، پیام آماده سفارش شامل نام اکانت و قیمت دقیق باز می‌شود.{' '}
                <Link href="/policy" className="order-policy-link">شرایط ضمانت و بازگشت وجه</Link>
              </p>
            </div>
          ) : (
            <div className="order-auth-pane">
              <p className="order-auth-intro">
                ورود با شماره موبایل اختیاری است؛ برای ذخیره سابقه و پیگیری آسان‌تر سفارش می‌توانید شماره خود را تایید کنید.
              </p>
              {registeredPhone ? (
                <div className="order-auth-done">
                  <p>شماره موبایل شما (<span dir="ltr">{registeredPhone}</span>) ثبت شده است.</p>
                  <button type="button" className="pay-button" onClick={() => setActiveTab('telegram')}>
                    ادامه و ثبت سفارش در تلگرام
                  </button>
                </div>
              ) : (
                <PhoneAuth
                  onSuccess={(phone) => {
                    setRegisteredPhone(phone);
                    setActiveTab('telegram');
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          padding: 16px;
        }
        .modal-container {
          position: relative;
          background: var(--site-surface, #111);
          border: 1px solid var(--site-line, #292929);
          border-radius: 22px;
          max-width: 500px;
          width: 100%;
          max-height: 92vh;
          overflow-y: auto;
          box-shadow: 0 32px 80px rgba(0, 0, 0, 0.45);
        }
        .close-button {
          position: absolute;
          top: 16px;
          left: 16px;
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--site-raised, #191919);
          border: 1px solid var(--site-line, #292929);
          border-radius: 99px;
          color: var(--site-ink, #f5f5f7);
          cursor: pointer;
          z-index: 10;
        }
        .modal-header {
          padding: 22px 22px 18px;
          border-bottom: 1px solid var(--site-line, #292929);
        }
        .product-info-small {
          display: flex;
          align-items: center;
          gap: 14px;
          padding-left: 44px;
        }
        .order-logo-wrap {
          width: 54px;
          height: 54px;
          border-radius: 14px;
          background: #fff;
          display: grid;
          place-items: center;
          padding: 6px;
          flex-shrink: 0;
        }
        .product-name {
          font-size: 16px;
          font-weight: 700;
          color: var(--site-ink, #f5f5f7);
          margin: 0 0 6px;
          line-height: 1.6;
        }
        .product-price {
          font-size: 13px;
          color: var(--site-accent-text, #f4d548);
          font-weight: 600;
          margin: 0;
        }
        .order-tabs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          padding: 14px 22px 0;
        }
        .order-tab-btn {
          min-height: 44px;
          border-radius: 12px;
          border: 1px solid var(--site-line, #292929);
          background: transparent;
          color: var(--site-muted, #b0b0b8);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }
        .order-tab-btn.is-active {
          background: var(--site-raised, #191919);
          color: var(--site-ink, #f5f5f7);
          border-color: var(--site-accent-text, #f4d548);
        }
        .modal-content {
          padding: 20px 22px 24px;
        }
        .order-summary-pane {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .payment-summary {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 16px;
          background: var(--site-raised, #191919);
          border: 1px solid var(--site-line, #292929);
          border-radius: 14px;
        }
        .summary-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          font-size: 13px;
          line-height: 1.7;
          color: var(--site-muted, #b0b0b8);
        }
        .summary-row span:last-child {
          color: var(--site-ink, #f5f5f7);
          text-align: left;
        }
        .summary-row.total {
          padding-top: 12px;
          border-top: 1px solid var(--site-line, #292929);
          font-size: 16px;
          font-weight: 700;
        }
        .summary-row.total span:last-child {
          color: var(--site-accent-text, #f4d548);
        }
        .order-phone-badge {
          margin: 0;
          padding: 10px 14px;
          border-radius: 10px;
          background: rgba(16, 185, 129, 0.14);
          border: 1px solid rgba(16, 185, 129, 0.35);
          color: #6ee7b7;
          font-size: 13px;
          text-align: center;
        }
        .pay-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          min-height: 52px;
          padding: 14px 20px;
          background: var(--site-accent, #f4d548);
          color: #171713;
          font-size: 15px;
          font-weight: 700;
          border: none;
          border-radius: 99px;
          text-decoration: none;
          cursor: pointer;
        }
        .security-note {
          margin: 0;
          font-size: 12px;
          line-height: 1.9;
          text-align: center;
          color: var(--site-muted, #b0b0b8);
        }
        .order-policy-link {
          color: var(--site-accent-text, #f4d548);
          text-decoration: underline;
        }
        .order-auth-intro {
          margin: 0 0 16px;
          font-size: 13px;
          line-height: 1.9;
          color: var(--site-muted, #b0b0b8);
        }
        .order-auth-done {
          display: flex;
          flex-direction: column;
          gap: 14px;
          text-align: center;
          color: var(--site-ink, #f5f5f7);
          font-size: 14px;
        }
      `}</style>
    </div>
  );
};

export default PurchaseModal;
