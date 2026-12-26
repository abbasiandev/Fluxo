import { invalidatePrices } from '@/lib/live-prices';
import { usePrices } from '@/components/LivePrices';
import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Product } from '@/data/products';
import { PhoneAuth } from '@/components/Auth/PhoneAuth';
import {
  createInquiry,
  getCachedPaymentConfig,
  getPaymentConfig,
  requestOnlinePayment,
  validateCoupon,
} from '@/lib/api';
import { asset } from '@/lib/assets';
import { DELIVERY_MODE_LABEL, ROUTES, SUPPORT_HOURS_LABEL, SUPPORT_URL } from '@/lib/constants';
import { useAuth } from '@/context/AuthContext';

interface PurchaseModalProps {
  product: Product;
  onClose: () => void;
  selectedPlan?: {
    label: string;
    durationLabel: string;
    price: number;
  };
}

type OrderTab = 'telegram' | 'account';

const STRICT_EMAIL_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function isValidActivationEmail(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 160) return false;
  if (/\s/.test(cleaned) || cleaned.includes('..')) return false;
  if (/[^\x00-\x7F]/.test(cleaned)) return false;
  if (!STRICT_EMAIL_RE.test(cleaned)) return false;
  const parts = cleaned.split('@');
  if (parts.length !== 2) return false;
  const domainParts = parts[1].split('.');
  const tld = domainParts[domainParts.length - 1] || '';
  return tld.length >= 2 && /^[a-zA-Z]{2,}$/.test(tld);
}

/**
 * Frictionless Order Modal:
 * - Optional coupon validation with instant Toman price recalculation.
 * - Online Zarinpal checkout automatically activates when enabled on the server.
 * - Always keeps instant pre-filled Telegram + no-VPN callback ordering live.
 */
export const PurchaseModal: React.FC<PurchaseModalProps> = ({ product, onClose, selectedPlan }) => {
  const { user } = useAuth();
  const { retry: retryPrices } = usePrices();
  const basePrice = selectedPlan ? selectedPlan.price : product.price;
  const effectiveDuration = selectedPlan ? selectedPlan.durationLabel : product.duration;
  const effectiveProductName = selectedPlan ? `${product.name} — ${selectedPlan.label}` : product.name;

  const [activeTab, setActiveTab] = useState<OrderTab>('telegram');
  const [phoneInput, setPhoneInput] = useState(user?.phone_number || '');
  const [emailInput, setEmailInput] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; finalAmount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [onlineEnabled, setOnlineEnabled] = useState(
    () => getCachedPaymentConfig()?.online_payment_enabled ?? true,
  );
  const [submitting, setSubmitting] = useState(false);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);
  const [callbackSaved, setCallbackSaved] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [formError, setFormError] = useState('');
  const [copied, setCopied] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const submitInFlightRef = useRef(false);
  const couponReqIdRef = useRef(0);

  const effectivePrice = appliedCoupon ? appliedCoupon.finalAmount : basePrice;
  const emailValid = isValidActivationEmail(emailInput);
  const emailInvalid = emailTouched && !emailValid;

  useEffect(() => {
    if (user?.phone_number && !phoneInput) setPhoneInput(user.phone_number);
  }, [user?.phone_number, phoneInput]);

  useEffect(() => {
    let cancelled = false;
    getPaymentConfig()
      .then((cfg) => {
        if (!cancelled) setOnlineEnabled(Boolean(cfg.online_payment_enabled));
      })
      .catch(() => {
        if (!cancelled) setOnlineEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    'ضمانت بازگشت وجه تا فعال‌سازی';

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponMsg({ text: 'لطفاً کد تخفیف را وارد کنید.', ok: false });
      return;
    }
    const reqId = ++couponReqIdRef.current;
    setCouponBusy(true);
    setCouponMsg(null);
    try {
      const res = await validateCoupon(code, basePrice);
      if (reqId !== couponReqIdRef.current) return;
      if (res.valid) {
        setAppliedCoupon({
          code: res.code,
          discount: res.discount_toman,
          finalAmount: res.final_amount,
        });
        setCouponMsg({ text: res.message, ok: true });
      } else {
        setAppliedCoupon(null);
        setCouponMsg({ text: res.message, ok: false });
      }
    } catch {
      if (reqId !== couponReqIdRef.current) return;
      setCouponMsg({ text: 'بررسی کد تخفیف موقتاً ناموفق بود.', ok: false });
    } finally {
      if (reqId === couponReqIdRef.current) setCouponBusy(false);
    }
  };

  const buildTelegramUrl = (code: string | null) => {
    const lines = [
      `سلام، قصد خرید اشتراک «${effectiveProductName}» (${product.nameEn}) به مدت ${effectiveDuration} با مبلغ ${effectivePrice.toLocaleString('fa-IR')} تومان از فلوکسو را دارم.`,
    ];
    if (selectedPlan) lines.push(`پلن انتخابی: ${selectedPlan.label}`);
    if (appliedCoupon) lines.push(`کد تخفیف: ${appliedCoupon.code} (-${appliedCoupon.discount.toLocaleString('fa-IR')} تومان)`);
    if (code) lines.push(`کد پیگیری: ${code}`);
    if (phoneInput.trim()) lines.push(`شماره پیگیری: ${phoneInput.trim()}`);
    if (emailInput.trim()) lines.push(`ایمیل فعال‌سازی: ${emailInput.trim()}`);
    return `${SUPPORT_URL}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const requireValidActivationEmail = (): string | null => {
    setEmailTouched(true);
    const cleaned = emailInput.trim().toLowerCase();
    if (!isValidActivationEmail(cleaned)) {
      setFormError('لطفاً یک ایمیل معتبر وارد کنید (مثلاً name@gmail.com) — وارد کردن ایمیل فعال‌سازی الزامی است.');
      emailInputRef.current?.focus();
      return null;
    }
    return cleaned;
  };

  const requireTermsAccepted = () => {
    if (!termsAccepted) {
      setFormError('لطفاً پیش از ادامه، تیک تایید مطالعه قوانین خرید و شرایط بازگشت وجه را فعال کنید.');
      return false;
    }
    return true;
  };

  const handleOnlinePayment = async () => {
    if (submitInFlightRef.current) return;
    setFormError('');
    const validEmail = requireValidActivationEmail();
    if (!validEmail) return;
    if (!requireTermsAccepted()) return;
    const cleanPhone = phoneInput.trim();
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
      setFormError('برای پرداخت آنلاین و دریافت کد پیگیری، لطفاً شماره موبایل معتبر وارد کنید.');
      return;
    }
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const res = await requestOnlinePayment({
        product_slug: product.slug,
        product_name: product.name,
        amount_toman: basePrice,
        customer_phone: cleanPhone,
        activation_email: validEmail,
        coupon_code: appliedCoupon?.code,
        plan_label: selectedPlan?.label,
      });
      setTrackingCode(res.tracking_code);
      window.location.href = res.payment_url;
    } catch (err) {
      if (err instanceof Error && 'status' in err && err.status === 409) {
        invalidatePrices();
        retryPrices();
      }
      setFormError(err instanceof Error ? err.message : 'اتصال به درگاه پرداخت ناموفق بود.');
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleTelegramOrder = async () => {
    if (submitInFlightRef.current) return;
    setFormError('');
    const validEmail = requireValidActivationEmail();
    if (!validEmail) return;
    if (!requireTermsAccepted()) return;
    submitInFlightRef.current = true;
    setSubmitting(true);
    let generatedCode = trackingCode;
    if (!generatedCode) {
      try {
        const record = await createInquiry({
          kind: 'order',
          product_slug: product.slug,
          product_name: effectiveProductName,
          quoted_price: effectivePrice,
          customer_phone: phoneInput.trim() || undefined,
          activation_email: validEmail,
          coupon_code: appliedCoupon?.code,
          discount_toman: appliedCoupon?.discount,
          note: selectedPlan
            ? `ثبت سفارش پلن ${selectedPlan.label} (ادامه در تلگرام)`
            : 'ثبت سفارش از مودال محصول (ادامه در تلگرام)',
        });
        generatedCode = record.tracking_code;
        setTrackingCode(generatedCode);
      } catch {
        /* Always let user reach Telegram even if backend call times out. */
      }
    }
    submitInFlightRef.current = false;
    setSubmitting(false);
    window.open(buildTelegramUrl(generatedCode), '_blank', 'noopener,noreferrer');
  };

  const handleNoTelegramOrder = async () => {
    if (submitInFlightRef.current) return;
    setFormError('');
    const validEmail = requireValidActivationEmail();
    if (!validEmail) return;
    if (!requireTermsAccepted()) return;
    const cleanPhone = phoneInput.trim();
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
      setFormError('برای هماهنگی پیامکی یا تماس، لطفاً شماره موبایل معتبر وارد کنید.');
      return;
    }
    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const record = await createInquiry({
        kind: 'order',
        product_slug: product.slug,
        product_name: effectiveProductName,
        quoted_price: effectivePrice,
        customer_phone: cleanPhone,
        activation_email: validEmail,
        coupon_code: appliedCoupon?.code,
        discount_toman: appliedCoupon?.discount,
        note: selectedPlan
          ? `هماهنگی بدون تلگرام — پلن ${selectedPlan.label}`
          : 'هماهنگی بدون تلگرام (تماس / پیامک)',
      });
      setTrackingCode(record.tracking_code);
      setCallbackSaved(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ثبت سفارش ناموفق بود. لطفاً دوباره تلاش کنید.');
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCopyCode = () => {
    if (!trackingCode) return;
    navigator.clipboard?.writeText(trackingCode).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };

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
                {effectivePrice.toLocaleString('fa-IR')} تومان · {effectiveDuration}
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
            ثبت سریع سفارش
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'account'}
            className={`order-tab-btn ${activeTab === 'account' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('account')}
          >
            ورود با شماره موبایل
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
                  <span>قیمت اشتراک</span>
                  <span>{basePrice.toLocaleString('fa-IR')} تومان</span>
                </div>
                <div className="summary-row">
                  <span>هزینه تحویل دیجیتال و مالیات</span>
                  <span>۰ تومان (رایگان)</span>
                </div>
                <div className="summary-row">
                  <span>نحوه تحویل</span>
                  <span>{DELIVERY_MODE_LABEL}</span>
                </div>
                <div className="summary-row">
                  <span>ضمانت</span>
                  <span>{warrantySpec}</span>
                </div>
                {selectedPlan && (
                  <div className="summary-row">
                    <span>پلن انتخابی</span>
                    <span>{selectedPlan.label}</span>
                  </div>
                )}
                {appliedCoupon && (
                  <div className="summary-row discount-row">
                    <span>تخفیف ({appliedCoupon.code})</span>
                    <span>−{appliedCoupon.discount.toLocaleString('fa-IR')} تومان</span>
                  </div>
                )}
                <div className="summary-row total">
                  <span>مبلغ نهایی</span>
                  <span>
                    {appliedCoupon && (
                      <del className="summary-strike">{basePrice.toLocaleString('fa-IR')}</del>
                    )}{' '}
                    {effectivePrice.toLocaleString('fa-IR')} تومان
                  </span>
                </div>
              </div>

              {trackingCode && (
                <div className="order-code-banner" role="status">
                  <div>
                    <small>{callbackSaved ? 'سفارش شما ثبت شد!' : 'کد پیگیری اختصاصی شما:'}</small>
                    <strong dir="ltr">{trackingCode}</strong>
                  </div>
                  <button type="button" className="order-copy-btn" onClick={handleCopyCode}>
                    {copied ? 'کپی شد ✓' : 'کپی کد'}
                  </button>
                </div>
              )}

              {callbackSaved ? (
                <div className="order-callback-done">
                  <p>
                    تیم پشتیبانی فلوکسو در ساعات پاسخگویی ({SUPPORT_HOURS_LABEL}) برای هماهنگی با شماره{' '}
                    <span dir="ltr">{phoneInput}</span> تماس می‌گیرد.
                  </p>
                  <div className="order-callback-links">
                    <Link href="/account#track" prefetch={false} className="pay-button order-telegram-cta" onClick={onClose}>
                      پیگیری وضعیت سفارش ←
                    </Link>
                    <a
                      href={buildTelegramUrl(trackingCode)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="order-secondary-btn"
                    >
                      ادامه در تلگرام (اختیاری) ↗
                    </a>
                  </div>
                </div>
              ) : (
                <>
                  <div className="order-optional-fields">
                    <label>
                      <span>شماره موبایل (برای کد پیگیری و هماهنگی)</span>
                      <input
                        type="tel"
                        dir="ltr"
                        placeholder="09123456789"
                        value={phoneInput}
                        onChange={(event) => setPhoneInput(event.target.value)}
                      />
                    </label>
                    <label>
                      <span>ایمیل فعال‌سازی (الزامی *)</span>
                      <input
                        ref={emailInputRef}
                        type="email"
                        dir="ltr"
                        required
                        autoComplete="email"
                        aria-invalid={emailInvalid}
                        placeholder="you@gmail.com"
                        className={emailInvalid ? 'is-invalid' : undefined}
                        value={emailInput}
                        onBlur={() => setEmailTouched(true)}
                        onChange={(event) => {
                          setEmailInput(event.target.value);
                          if (formError.includes('ایمیل')) setFormError('');
                        }}
                      />
                      {emailInvalid && (
                        <small className="coupon-msg is-err">
                          لطفاً یک ایمیل انگلیسی معتبر وارد کنید (مثال: name@gmail.com).
                        </small>
                      )}
                    </label>
                    <div className="coupon-row-wrap">
                      <span className="coupon-label">کد تخفیف (اختیاری)</span>
                      <div className="coupon-row">
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="WELCOME5"
                          value={couponInput}
                          onChange={(event) => setCouponInput(event.target.value)}
                        />
                        <button
                          type="button"
                          className="coupon-apply-btn"
                          disabled={couponBusy}
                          onClick={handleApplyCoupon}
                        >
                          {couponBusy ? '...' : 'اعمال'}
                        </button>
                      </div>
                      {couponMsg && (
                        <small className={`coupon-msg ${couponMsg.ok ? 'is-ok' : 'is-err'}`}>
                          {couponMsg.text}
                        </small>
                      )}
                    </div>
                  </div>

                  <label className="terms-checkbox-label">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => {
                        setTermsAccepted(event.target.checked);
                        if (event.target.checked && formError.includes('تیک تایید')) setFormError('');
                      }}
                    />
                    <span>
                      <Link href={ROUTES.terms} prefetch={false} className="order-policy-link">قوانین و مقررات</Link>،{' '}
                      <Link href={`${ROUTES.policy}#delivery`} prefetch={false} className="order-policy-link">شرایط تحویل دیجیتال</Link> و{' '}
                      <Link href={`${ROUTES.policy}#warranty`} prefetch={false} className="order-policy-link">رویه لغو و بازگشت وجه</Link> را مطالعه کرده و می‌پذیرم.
                    </span>
                  </label>

                  {formError && <p className="order-error-msg">{formError}</p>}

                  {onlineEnabled ? (
                    <>
                      <button
                        type="button"
                        className="pay-button order-telegram-cta"
                        disabled={submitting}
                        onClick={handleOnlinePayment}
                      >
                        {submitting ? 'در حال انتقال به درگاه بانکی...' : 'پرداخت آنلاین امن (درگاه بانکی) ←'}
                      </button>
                      <button
                        type="button"
                        className="order-secondary-btn"
                        disabled={submitting}
                        onClick={handleTelegramOrder}
                      >
                        ثبت سفارش در تلگرام ↗
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="pay-button order-telegram-cta"
                        disabled={submitting}
                        onClick={handleTelegramOrder}
                      >
                        {submitting ? 'در حال ثبت کد پیگیری...' : 'ثبت سفارش و ادامه در تلگرام ↗'}
                      </button>
                      <button
                        type="button"
                        className="order-secondary-btn"
                        disabled={submitting}
                        onClick={handleNoTelegramOrder}
                      >
                        تلگرام ندارید؟ ثبت برای هماهنگی پیامکی / تماس
                      </button>
                    </>
                  )}
                </>
              )}

              <p className="security-note">
                اطلاعات شما فقط برای فعال‌سازی و پیگیری سفارش استفاده می‌شود.{' '}
                <Link href={ROUTES.terms} prefetch={false} className="order-policy-link">قوانین و مقررات و بازگشت وجه</Link>
              </p>
            </div>
          ) : (
            <div className="order-auth-pane">
              <p className="order-auth-intro">
                ورود با شماره موبایل اختیاری است؛ برای ذخیره سابقه و پیگیری آسان‌تر تمام سفارش‌ها می‌توانید وارد شوید.
              </p>
              {user?.phone_number ? (
                <div className="order-auth-done">
                  <p>شماره موبایل شما (<span dir="ltr">{user.phone_number}</span>) ثبت شده است.</p>
                  <button type="button" className="pay-button" onClick={() => setActiveTab('telegram')}>
                    ادامه ثبت سفارش
                  </button>
                </div>
              ) : (
                <PhoneAuth
                  onSuccess={(phone) => {
                    setPhoneInput(phone);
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
          direction: rtl;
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
        .modal-header { padding: 24px 24px 16px; border-bottom: 1px solid var(--site-line, #292929); }
        .product-info-small { display: flex; align-items: center; gap: 14px; padding-left: 44px; }
        .order-logo-wrap { background: #fff; border-radius: 12px; padding: 6px; display: flex; flex-shrink: 0; }
        .product-name { margin: 0 0 4px; font-size: 16px; font-weight: 700; color: var(--site-ink, #f5f5f7); }
        .product-price { margin: 0; font-size: 13px; color: var(--site-accent-text, #f4d548); }
        .order-tabs { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid var(--site-line, #292929); }
        .order-tab-btn {
          padding: 13px 12px;
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          color: var(--site-muted, #b0b0b8);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }
        .order-tab-btn.is-active {
          color: var(--site-accent-text, #f4d548);
          border-bottom-color: var(--site-accent-text, #f4d548);
          background: var(--site-raised, #191919);
        }
        .modal-content { padding: 20px 24px 24px; }
        .payment-summary {
          background: var(--site-raised, #191919);
          border: 1px solid var(--site-line, #292929);
          border-radius: 16px;
          padding: 14px 16px;
          margin-bottom: 14px;
        }
        .summary-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          font-size: 13px;
          color: var(--site-muted, #b0b0b8);
          padding: 6px 0;
        }
        .summary-row span:last-child { color: var(--site-ink, #f5f5f7); text-align: left; }
        .summary-row.discount-row span:last-child { color: #6ee7b7; font-weight: 700; }
        :global(:root[data-theme='light']) .summary-row.discount-row span:last-child { color: #047857; }
        .summary-strike { color: var(--site-muted, #b0b0b8); font-size: 12px; font-weight: 400; margin-left: 4px; }
        .summary-row.total {
          margin-top: 8px;
          padding-top: 10px;
          border-top: 1px solid var(--site-line, #292929);
          font-size: 15px;
          font-weight: 700;
        }
        .summary-row.total span:last-child { color: var(--site-accent-text, #f4d548); }
        .order-code-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 14px;
          border: 1px solid var(--site-accent-text, #f4d548);
          background: rgba(244, 213, 72, 0.08);
          margin-bottom: 14px;
        }
        .order-code-banner small { display: block; font-size: 11px; color: var(--site-muted, #b0b0b8); margin-bottom: 2px; }
        .order-code-banner strong { font-size: 17px; letter-spacing: 1px; color: var(--site-accent-text, #f4d548); }
        .order-copy-btn {
          padding: 7px 12px;
          border-radius: 99px;
          border: 1px solid var(--site-accent-text, #f4d548);
          background: transparent;
          color: var(--site-accent-text, #f4d548);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .order-optional-fields { display: grid; gap: 10px; margin-bottom: 14px; }
        .order-optional-fields label { display: grid; gap: 5px; }
        .order-optional-fields label span, .coupon-label { font-size: 12px; color: var(--site-muted, #b0b0b8); }
        .order-optional-fields input {
          width: 100%;
          min-height: 44px;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid var(--site-line, #292929);
          background: var(--site-bg, #050505);
          color: var(--site-ink, #f5f5f7);
          font-size: 14px;
        }
        .order-optional-fields input:focus { outline: none; border-color: var(--site-accent-text, #f4d548); }
        .order-optional-fields input.is-invalid { border-color: rgba(239, 68, 68, 0.85); }
        .coupon-row-wrap { display: grid; gap: 5px; }
        .coupon-row { display: flex; gap: 8px; }
        .coupon-row input { flex: 1; min-width: 0; }
        .coupon-apply-btn {
          min-width: 82px;
          min-height: 44px;
          padding: 8px 16px;
          border-radius: 12px;
          border: 1px solid var(--site-accent-text, #f4d548);
          background: transparent;
          color: var(--site-accent-text, #f4d548);
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }
        .coupon-apply-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .coupon-msg { font-size: 12px; }
        .coupon-msg.is-ok { color: #6ee7b7; }
        .coupon-msg.is-err { color: #fca5a5; }
        :global(:root[data-theme='light']) .coupon-msg.is-ok { color: #047857; }
        :global(:root[data-theme='light']) .coupon-msg.is-err { color: #b91c1c; }
        .order-error-msg {
          margin: 0 0 12px;
          padding: 10px 12px;
          border-radius: 10px;
          background: rgba(239, 68, 68, 0.14);
          border: 1px solid rgba(239, 68, 68, 0.4);
          color: #fca5a5;
          font-size: 12px;
        }
        :global(:root[data-theme='light']) .order-error-msg { color: #b91c1c; }
        .pay-button {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 50px;
          padding: 12px 20px;
          border: none;
          border-radius: 99px;
          background: var(--site-accent, #f4d548);
          color: #171713;
          font-size: 14px;
          font-weight: 700;
          text-decoration: none;
          cursor: pointer;
        }
        .pay-button:disabled { opacity: 0.65; cursor: not-allowed; }
        .order-secondary-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-top: 10px;
          min-height: 44px;
          padding: 10px 16px;
          border-radius: 99px;
          border: 1px solid var(--site-line, #292929);
          background: transparent;
          color: var(--site-ink, #f5f5f7);
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
        }
        .order-secondary-btn:hover { border-color: var(--site-accent-text, #f4d548); }
        .order-callback-done p { margin: 0 0 14px; font-size: 13px; line-height: 1.9; color: var(--site-ink, #f5f5f7); }
        .order-callback-links { display: grid; gap: 8px; }
        .security-note { margin: 14px 0 0; font-size: 12px; line-height: 1.9; color: var(--site-muted, #b0b0b8); text-align: center; }
        .order-policy-link { color: var(--site-accent-text, #f4d548); text-decoration: underline; }
        .order-auth-intro { margin: 0 0 14px; font-size: 13px; line-height: 1.9; color: var(--site-muted, #b0b0b8); }
        .order-auth-done p { margin: 0 0 14px; font-size: 14px; color: var(--site-ink, #f5f5f7); }
      `}</style>
    </div>
  );
};

export default PurchaseModal;
