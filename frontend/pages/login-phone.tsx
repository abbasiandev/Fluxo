import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { NavigationBar, Footer } from '@/components/Layout';
import { ApiError, sendOtp } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { normalizeDigits, normalizeIranianPhone, normalizeOtp } from '@/lib/phone';
import { BUSINESS_PROFILE, ROUTES, SITE_URL } from '@/lib/constants';

export default function LoginPhone() {
  const router = useRouter();
  const { user, loading: authLoading, loginWithPhone, logout } = useAuth();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [canonicalPhone, setCanonicalPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<'send' | 'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const sendInFlight = useRef(false);
  const verifyInFlight = useRef(false);

  // Countdown timer for resend OTP
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const formatCountdown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendInFlight.current) return;
    setError('');

    const cleanPhone = normalizeIranianPhone(phoneNumber);
    if (!cleanPhone) {
      setError('شماره موبایل وارد شده صحیح نیست (مثال: 09123456789 یا +989123456789)');
      return;
    }

    sendInFlight.current = true;
    setLoading(true);
    setBusyAction('send');

    try {
      const res = await sendOtp(cleanPhone);
      const serverPhone = normalizeIranianPhone(res.phone_number) ?? cleanPhone;
      setCanonicalPhone(serverPhone);
      setStep('otp');
      setOtp(['', '', '', '', '']);
      setCountdown(Math.max(0, res.resend_after ?? 60));
      setTimeout(() => document.getElementById('otp-0')?.focus(), 150);
    } catch (err: unknown) {
      const apiError = err instanceof ApiError ? err : null;
      if (apiError?.status === 429 && apiError.retryAfter !== null) {
        setCountdown(apiError.retryAfter);
        setError(`لطفاً ${formatCountdown(apiError.retryAfter)} دیگر برای ارسال کد صبر کنید.`);
      } else {
        setError(err instanceof Error ? err.message : 'خطا در ارسال کد تایید');
      }
    } finally {
      sendInFlight.current = false;
      setLoading(false);
      setBusyAction(null);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (loading || verifyInFlight.current) return;
    const digits = normalizeOtp(value);
    const newOtp = [...otp];
    if (digits.length > 1) {
      const startIndex = digits.length === 5 ? 0 : index;
      digits.split('').forEach((digit, offset) => {
        if (startIndex + offset < 5) newOtp[startIndex + offset] = digit;
      });
    } else {
      newOtp[index] = digits;
    }
    setError('');
    setOtp(newOtp);

    if (digits && index < 4) {
      const nextInput = document.getElementById(`otp-${Math.min(index + digits.length, 4)}`);
      nextInput?.focus();
    }

    if (newOtp.every((d) => d !== '') && digits) {
      executeOtpVerification(newOtp.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      document.getElementById(`otp-${index - 1}`)?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    if (loading || verifyInFlight.current) return;
    const pastedData = normalizeOtp(e.clipboardData.getData('text'));
    if (!pastedData) return;

    setError('');
    const newOtp = pastedData.split('').concat(Array(5 - pastedData.length).fill(''));
    setOtp(newOtp);

    const focusIndex = Math.min(pastedData.length, 4);
    document.getElementById(`otp-${focusIndex}`)?.focus();

    if (pastedData.length === 5) {
      executeOtpVerification(pastedData);
    }
  };

  const executeOtpVerification = async (otpCode: string) => {
    if (verifyInFlight.current || !canonicalPhone) return;
    verifyInFlight.current = true;
    setLoading(true);
    setBusyAction('verify');
    setError('');

    try {
      await loginWithPhone(canonicalPhone, normalizeDigits(otpCode));
      router.push('/account');
    } catch (err: unknown) {
      const apiError = err instanceof ApiError ? err : null;
      if (apiError?.status === 429 && apiError.retryAfter !== null) {
        setCountdown(apiError.retryAfter);
        setError(`لطفاً ${formatCountdown(apiError.retryAfter)} دیگر صبر کنید.`);
      } else {
        setError(err instanceof Error ? err.message : 'کد وارد شده صحیح نیست');
      }
      setOtp(['', '', '', '', '']);
      document.getElementById('otp-0')?.focus();
    } finally {
      verifyInFlight.current = false;
      setLoading(false);
      setBusyAction(null);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpCode = otp.join('');
    if (otpCode.length !== 5) {
      setError('لطفاً کد ۵ رقمی را کامل وارد کنید');
      return;
    }
    await executeOtpVerification(otpCode);
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || loading || sendInFlight.current || !canonicalPhone) return;
    sendInFlight.current = true;
    setLoading(true);
    setBusyAction('resend');
    setError('');

    try {
      const res = await sendOtp(canonicalPhone);
      setCanonicalPhone(normalizeIranianPhone(res.phone_number) ?? canonicalPhone);
      setCountdown(Math.max(0, res.resend_after ?? 60));
      setOtp(['', '', '', '', '']);
      document.getElementById('otp-0')?.focus();
    } catch (err: unknown) {
      const apiError = err instanceof ApiError ? err : null;
      if (apiError?.status === 429 && apiError.retryAfter !== null) {
        setCountdown(apiError.retryAfter);
        setError(`لطفاً ${formatCountdown(apiError.retryAfter)} دیگر برای ارسال مجدد صبر کنید.`);
      } else {
        setError(err instanceof Error ? err.message : 'خطا در ارسال مجدد کد');
      }
    } finally {
      sendInFlight.current = false;
      setLoading(false);
      setBusyAction(null);
    }
  };

  const handlePhoneChange = (value: string) => {
    setPhoneNumber(value);
    setCanonicalPhone('');
    setError('');
  };

  const handleEditPhone = () => {
    if (loading) return;
    setStep('phone');
    setCanonicalPhone('');
    setOtp(['', '', '', '', '']);
    setCountdown(0);
    setError('');
  };

  const canonicalUrl = `${SITE_URL}/login-phone/`;

  return (
    <div className="rive-page" dir="rtl">
      <Head>
        <title>{`ورود با شماره موبایل | ${BUSINESS_PROFILE.brandNameFa}`}</title>
        <meta
          name="description"
          content={`ورود یا ثبت‌نام در ${BUSINESS_PROFILE.brandNameFa} با شماره موبایل و کد یکبار مصرف پیامکی`}
        />
        <link rel="canonical" href={canonicalUrl} key="canonical" />
        <meta property="og:title" content={`ورود با شماره موبایل | ${BUSINESS_PROFILE.brandNameFa}`} key="og:title" />
        <meta property="og:url" content={canonicalUrl} key="og:url" />
      </Head>

      <NavigationBar />

      <main id="main-content" tabIndex={-1} className="auth-page site-container">
        <div className="auth-shell">
          <header className="auth-hero">
            <span className="eyebrow">حساب کاربری {BUSINESS_PROFILE.brandNameFa}</span>
            {!authLoading && user ? (
              <>
                <h1>
                  شما وارد <span className="accent-text">حساب خود هستید.</span>
                </h1>
                <p>برای مشاهده سفارش‌ها، تیکت‌های پشتیبانی و پیگیری فعال‌سازی به پنل کاربری بروید.</p>
              </>
            ) : step === 'phone' ? (
              <>
                <h1>
                  ورود با <span className="accent-text">شماره موبایل</span>
                </h1>
                <p>برای دسترسی به سفارش‌ها و تیکت‌های پشتیبانی، شماره موبایل خود را وارد کنید.</p>
              </>
            ) : (
              <>
                <h1>
                  تأیید <span className="accent-text">کد پیامکی</span>
                </h1>
                <p>
                  کد ۵ رقمی ارسال‌شده به شماره{' '}
                  <strong dir="ltr">{canonicalPhone || phoneNumber}</strong> را وارد کنید.
                </p>
              </>
            )}
          </header>

          <section className="auth-card" aria-label="فرم ورود با شماره موبایل">
            {authLoading ? (
              <p className="account-muted account-center">در حال بررسی وضعیت ورود...</p>
            ) : user ? (
              <div className="auth-signed-in">
                <p>
                  واردشده با شماره <strong dir="ltr">{user.phone_number || user.username || ''}</strong>
                </p>
                <Link href="/account" prefetch={false} className="site-button auth-submit-btn">
                  ورود به حساب کاربری <span aria-hidden="true">←</span>
                </Link>
                <button type="button" className="compare-clear-btn" onClick={logout}>
                  خروج و تغییر حساب کاربری
                </button>
              </div>
            ) : step === 'phone' ? (
              <>
                <form className="auth-form" onSubmit={handlePhoneSubmit}>
                  <div className="auth-field">
                    <label htmlFor="phone-number">شماره موبایل</label>
                    <p className="auth-field-hint">با ۰۹ یا کد کشور ایران (<span dir="ltr">+98</span>) وارد کنید</p>
                    <input
                      id="phone-number"
                      type="tel"
                      placeholder="09123456789"
                      value={phoneNumber}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      className="auth-input"
                      dir="ltr"
                      maxLength={16}
                      inputMode="tel"
                      autoComplete="tel"
                      aria-describedby={error ? 'phone-error' : undefined}
                      aria-invalid={Boolean(error)}
                      disabled={loading}
                      autoFocus
                    />
                  </div>

                  {error && (
                    <div id="phone-error" role="alert" className="account-msg is-error">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !normalizeIranianPhone(phoneNumber)}
                    className="site-button auth-submit-btn"
                  >
                    {loading && busyAction === 'send' ? (
                      <>
                        <span className="auth-spinner" aria-hidden="true" />
                        <span>در حال ارسال پیامک...</span>
                      </>
                    ) : (
                      <>
                        <span>دریافت کد تأیید پیامکی</span>
                        <span aria-hidden="true">←</span>
                      </>
                    )}
                  </button>
                </form>

                <p className="auth-terms-note">
                  با ورود به {BUSINESS_PROFILE.brandNameFa}،{' '}
                  <Link href={ROUTES.terms} prefetch={false} className="order-policy-link">
                    قوانین و مقررات
                  </Link>{' '}
                  و{' '}
                  <Link href={ROUTES.privacy} prefetch={false} className="order-policy-link">
                    حریم خصوصی
                  </Link>{' '}
                  را می‌پذیرید.
                </p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleEditPhone}
                  disabled={loading}
                  className="auth-back-btn"
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span>ویرایش شماره (<span dir="ltr">{phoneNumber}</span>)</span>
                </button>

                <form className="auth-form" onSubmit={handleOtpSubmit}>
                  <div className="auth-otp-grid" dir="ltr" onPaste={handleOtpPaste}>
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        id={`otp-${index}`}
                        type="text"
                        inputMode="numeric"
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        className="auth-otp-input"
                        maxLength={1}
                        autoComplete={index === 0 ? 'one-time-code' : 'off'}
                        aria-label={`رقم ${index + 1} کد تایید`}
                        aria-describedby={error ? 'otp-error' : undefined}
                        aria-invalid={Boolean(error)}
                        disabled={loading}
                      />
                    ))}
                  </div>

                  {error && (
                    <div id="otp-error" role="alert" className="account-msg is-error">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || otp.some((d) => !d)}
                    className="site-button auth-submit-btn"
                  >
                    {busyAction === 'verify' ? (
                      <>
                        <span className="auth-spinner" aria-hidden="true" />
                        <span>در حال اعتبارسنجی...</span>
                      </>
                    ) : (
                      'تأیید و ورود به حساب کاربری'
                    )}
                  </button>

                  <div className="auth-resend-wrap">
                    {countdown > 0 ? (
                      <span>
                        امکان ارسال مجدد کد تا <strong dir="ltr">{formatCountdown(countdown)}</strong>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={loading}
                        className="auth-resend-btn"
                      >
                        {busyAction === 'resend' ? 'در حال ارسال مجدد...' : 'ارسال مجدد کد تأیید'}
                      </button>
                    )}
                  </div>
                </form>
              </>
            )}
          </section>

          <nav className="auth-footer-links" aria-label="لینک‌های کمکی">
            <Link href="/account#track" prefetch={false} className="text-link">
              پیگیری سفارش بدون ورود <span aria-hidden="true">←</span>
            </Link>
            <Link href="/" prefetch={false} className="text-link">
              بازگشت به صفحه اصلی
            </Link>
          </nav>
        </div>
      </main>

      <Footer />
    </div>
  );
}
