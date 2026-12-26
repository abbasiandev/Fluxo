import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { ApiError, sendOtp } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { normalizeIranianPhone, normalizeOtp } from '@/lib/phone';
import { ROUTES } from '@/lib/constants';

interface PhoneAuthProps {
  onSuccess: (phoneNumber: string) => void;
  hideHeading?: boolean;
}

type AuthStep = 'phone' | 'otp';

/**
 * Phone Authentication Component
 * Two-step authentication: phone number + OTP verification
 * Styled with canonical Fluxo `--site-*` tokens (Dark & Light safe).
 */
export const PhoneAuth: React.FC<PhoneAuthProps> = ({ onSuccess, hideHeading = false }) => {
  const [step, setStep] = useState<AuthStep>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [canonicalPhone, setCanonicalPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);

  const otpInputs = useRef<(HTMLInputElement | null)[]>([]);
  const sendInFlight = useRef(false);
  const verifyInFlight = useRef(false);
  const { loginWithPhone } = useAuth();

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
      setError('شماره موبایل معتبر نیست (مثال: 09123456789 یا +989123456789)');
      return;
    }

    sendInFlight.current = true;
    setIsLoading(true);

    try {
      const res = await sendOtp(cleanPhone);
      setCanonicalPhone(normalizeIranianPhone(res.phone_number) ?? cleanPhone);
      setStep('otp');
      setCountdown(res.resend_after ?? 60);
      setTimeout(() => otpInputs.current[0]?.focus(), 100);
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
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (isLoading || verifyInFlight.current) return;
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
      otpInputs.current[Math.min(index + digits.length, 4)]?.focus();
    }

    if (newOtp.every((digit) => digit !== '') && digits) {
      handleOtpSubmit(newOtp.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    if (isLoading || verifyInFlight.current) return;
    const pastedData = normalizeOtp(e.clipboardData.getData('text'));
    if (!pastedData) return;

    setError('');
    const newOtp = pastedData.split('').concat(Array(5 - pastedData.length).fill(''));
    setOtp(newOtp);

    const focusIndex = Math.min(pastedData.length, 4);
    otpInputs.current[focusIndex]?.focus();

    if (pastedData.length === 5) {
      handleOtpSubmit(pastedData);
    }
  };

  const handleOtpSubmit = async (otpCode: string) => {
    if (verifyInFlight.current || !canonicalPhone) return;
    verifyInFlight.current = true;
    setError('');
    setIsLoading(true);

    try {
      await loginWithPhone(canonicalPhone, otpCode);
      onSuccess(canonicalPhone);
    } catch (err: unknown) {
      const apiError = err instanceof ApiError ? err : null;
      if (apiError?.status === 429 && apiError.retryAfter !== null) {
        setCountdown(apiError.retryAfter);
        setError(`لطفاً ${formatCountdown(apiError.retryAfter)} دیگر صبر کنید.`);
      } else {
        setError(err instanceof Error ? err.message : 'کد وارد شده نادرست است');
      }
      setOtp(['', '', '', '', '']);
      otpInputs.current[0]?.focus();
    } finally {
      verifyInFlight.current = false;
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || isLoading || sendInFlight.current || !canonicalPhone) return;

    sendInFlight.current = true;
    setOtp(['', '', '', '', '']);
    setError('');
    setIsLoading(true);

    try {
      const res = await sendOtp(canonicalPhone);
      setCanonicalPhone(normalizeIranianPhone(res.phone_number) ?? canonicalPhone);
      setCountdown(res.resend_after ?? 60);
      otpInputs.current[0]?.focus();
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
      setIsLoading(false);
    }
  };

  const handleEditPhone = () => {
    if (isLoading) return;
    setStep('phone');
    setCanonicalPhone('');
    setOtp(['', '', '', '', '']);
    setCountdown(0);
    setError('');
  };

  return (
    <>
      <div className="phone-auth">
        {step === 'phone' && (
          <form onSubmit={handlePhoneSubmit} className="auth-form-inner">
            {!hideHeading && (
              <>
                <h3 className="auth-title">ورود با شماره موبایل</h3>
                <p className="auth-description">
                  برای ذخیره سابقه سفارش‌ها و دریافت کد پیگیری، شماره موبایل خود را وارد کنید
                </p>
              </>
            )}

            <div className="input-group">
              <label htmlFor="phone-auth-input" className="input-label">
                شماره موبایل
              </label>
              <p className="input-hint">
                با ۰۹ یا کد کشور (<span dir="ltr">+98</span>) وارد کنید
              </p>
              <input
                id="phone-auth-input"
                type="tel"
                dir="ltr"
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  setCanonicalPhone('');
                  setError('');
                }}
                placeholder="09123456789"
                className={`phone-input ${error ? 'is-invalid' : ''}`}
                maxLength={16}
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'phone-auth-error' : undefined}
                disabled={isLoading}
                autoFocus
              />
              {error && (
                <div id="phone-auth-error" role="alert" className="error-box">
                  {error}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="submit-button"
              disabled={isLoading || !normalizeIranianPhone(phoneNumber)}
            >
              {isLoading ? (
                <span className="loading-spinner" aria-hidden="true" />
              ) : (
                <>
                  <span>ارسال کد تأیید</span>
                  <span aria-hidden="true">←</span>
                </>
              )}
            </button>

            <p className="privacy-note">
              با ورود به سایت،{' '}
              <Link href={ROUTES.terms} prefetch={false} className="order-policy-link">
                قوانین و مقررات
              </Link>{' '}
              و{' '}
              <Link href={ROUTES.privacy} prefetch={false} className="order-policy-link">
                حریم خصوصی
              </Link>{' '}
              فلوکسو را می‌پذیرید
            </p>
          </form>
        )}

        {step === 'otp' && (
          <div className="otp-form-inner">
            <button
              className="back-link"
              type="button"
              onClick={handleEditPhone}
              disabled={isLoading}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>ویرایش شماره موبایل</span>
            </button>

            <h3 className="auth-title">کد تأیید را وارد کنید</h3>
            <p className="auth-description">
              کد تأیید ۵ رقمی به شماره{' '}
              <strong dir="ltr">{canonicalPhone || phoneNumber}</strong> ارسال شد
            </p>

            <div className="otp-inputs" dir="ltr" onPaste={handleOtpPaste}>
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpInputs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  className="otp-input"
                  maxLength={1}
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  aria-label={`رقم ${index + 1} کد تایید`}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'otp-auth-error' : undefined}
                  disabled={isLoading}
                />
              ))}
            </div>

            {error && (
              <div id="otp-auth-error" role="alert" className="error-box centered">
                {error}
              </div>
            )}

            {countdown > 0 ? (
              <p className="resend-timer">
                ارسال مجدد کد تا <strong dir="ltr">{formatCountdown(countdown)}</strong>
              </p>
            ) : (
              <button
                type="button"
                className="resend-button"
                onClick={handleResendOtp}
                disabled={isLoading}
              >
                ارسال مجدد کد تأیید
              </button>
            )}

            {isLoading && (
              <div className="verifying-message">
                <span className="loading-spinner small" aria-hidden="true" />
                <span>در حال تأیید کد...</span>
              </div>
            )}
          </div>
        )}
      </div>

      <style jsx>{`
        .phone-auth {
          width: 100%;
          color: var(--site-ink, #f5f5f7);
          font-family: var(--site-body, 'Vazirmatn', system-ui, sans-serif);
        }

        .auth-form-inner,
        .otp-form-inner {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .back-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 38px;
          padding: 6px 14px;
          background: transparent;
          border: 1px solid var(--site-line, #292929);
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted, #b0b0b8);
          cursor: pointer;
          border-radius: 99px;
          transition: border-color 0.2s ease, color 0.2s ease;
          width: fit-content;
        }

        .back-link:hover:not(:disabled) {
          border-color: var(--site-accent-text, #f4d548);
          color: var(--site-ink, #f5f5f7);
        }

        .back-link:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .auth-title {
          font-family: var(--site-body);
          font-size: 18px;
          font-weight: 700;
          color: var(--site-ink, #f5f5f7);
          margin: 0;
          text-align: center;
        }

        .auth-description {
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted, #b0b0b8);
          text-align: center;
          line-height: 1.9;
          margin: 0;
        }

        .auth-description strong {
          color: var(--site-accent-text, #f4d548);
          font-weight: 700;
          font-family: ui-monospace, SFMono-Regular, monospace;
        }

        .input-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .input-label {
          font-family: var(--site-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--site-ink, #f5f5f7);
        }

        .input-hint {
          margin: 0;
          font-size: 12px;
          color: var(--site-muted, #b0b0b8);
        }

        .phone-input {
          width: 100%;
          min-height: 48px;
          padding: 12px 16px;
          font-family: ui-monospace, SFMono-Regular, monospace;
          font-size: 16px;
          letter-spacing: 0.06em;
          color: var(--site-ink, #f5f5f7);
          background: var(--site-bg, #050505);
          border: 1px solid var(--site-line, #292929);
          border-radius: 14px;
          transition: border-color 0.2s ease;
          direction: ltr;
          text-align: center;
        }

        .phone-input::placeholder {
          color: var(--site-muted, #b0b0b8);
          opacity: 0.7;
        }

        .phone-input:focus {
          outline: none;
          border-color: var(--site-accent-text, #f4d548);
        }

        .phone-input.is-invalid {
          border-color: rgba(239, 68, 68, 0.85);
        }

        .phone-input:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .error-box {
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(239, 68, 68, 0.14);
          border: 1px solid rgba(239, 68, 68, 0.4);
          font-family: var(--site-body);
          font-size: 12px;
          line-height: 1.8;
          color: #fca5a5;
        }

        .error-box.centered {
          text-align: center;
        }

        :global(:root[data-theme='light']) .error-box {
          color: #b91c1c;
        }

        .submit-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          min-height: 50px;
          padding: 12px 24px;
          background: var(--site-accent, #f4d548);
          color: #171713;
          font-family: var(--site-body);
          font-size: 14px;
          font-weight: 700;
          border: 1px solid var(--site-accent, #f4d548);
          border-radius: 99px;
          cursor: pointer;
          transition: transform 0.2s ease, background 0.2s ease;
        }

        .submit-button:hover:not(:disabled) {
          background: #ffdf58;
          transform: translateY(-1px);
        }

        .submit-button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .privacy-note {
          font-family: var(--site-body);
          font-size: 12px;
          color: var(--site-muted, #b0b0b8);
          text-align: center;
          line-height: 1.9;
          margin: 0;
        }

        .otp-inputs {
          display: flex;
          gap: 10px;
          justify-content: center;
          direction: ltr;
        }

        .otp-input {
          width: 48px;
          height: 56px;
          font-family: ui-monospace, SFMono-Regular, monospace;
          font-size: 20px;
          font-weight: 700;
          color: var(--site-ink, #f5f5f7);
          text-align: center;
          background: var(--site-bg, #050505);
          border: 1px solid var(--site-line, #292929);
          border-radius: 14px;
          transition: border-color 0.2s ease, transform 0.15s ease;
        }

        .otp-input:focus {
          outline: none;
          border-color: var(--site-accent-text, #f4d548);
          transform: translateY(-1px);
        }

        .otp-input:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .resend-timer {
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted, #b0b0b8);
          text-align: center;
          margin: 0;
        }

        .resend-timer strong {
          color: var(--site-accent-text, #f4d548);
          font-family: ui-monospace, SFMono-Regular, monospace;
        }

        .resend-button {
          min-height: 40px;
          padding: 8px 18px;
          background: transparent;
          border: 1px solid var(--site-line, #292929);
          border-radius: 99px;
          font-family: var(--site-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--site-accent-text, #f4d548);
          cursor: pointer;
          transition: border-color 0.2s ease, background 0.2s ease;
          align-self: center;
        }

        .resend-button:hover:not(:disabled) {
          background: var(--site-raised, #191919);
          border-color: var(--site-accent-text, #f4d548);
        }

        .resend-button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .verifying-message {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-family: var(--site-body);
          font-size: 13px;
          color: var(--site-muted, #b0b0b8);
        }

        .loading-spinner {
          display: inline-block;
          width: 18px;
          height: 18px;
          border: 2px solid rgba(23, 23, 19, 0.25);
          border-top-color: #171713;
          border-radius: 50%;
          animation: spin 0.65s linear infinite;
        }

        .loading-spinner.small {
          width: 15px;
          height: 15px;
          border-color: var(--site-line, #292929);
          border-top-color: var(--site-accent-text, #f4d548);
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 540px) {
          .otp-input {
            width: 44px;
            height: 50px;
            font-size: 18px;
          }

          .otp-inputs {
            gap: 8px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .loading-spinner,
          .loading-spinner.small {
            animation: none;
          }
          .submit-button:hover:not(:disabled),
          .otp-input:focus {
            transform: none;
          }
        }
      `}</style>
    </>
  );
};

export default PhoneAuth;
