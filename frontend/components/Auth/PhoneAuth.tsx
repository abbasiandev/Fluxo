import React, { useState, useRef, useEffect } from 'react';
import { ApiError, sendOtp } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { normalizeIranianPhone, normalizeOtp } from '@/lib/phone';
import { ROUTES } from '@/lib/constants';

interface PhoneAuthProps {
  onSuccess: (phoneNumber: string) => void;
}

type AuthStep = 'phone' | 'otp';

/**
 * Phone Authentication Component
 * Two-step authentication: phone number + OTP verification
 */
export const PhoneAuth: React.FC<PhoneAuthProps> = ({ onSuccess }) => {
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

  // Countdown timer for resend OTP
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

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

    if (newOtp.every(digit => digit !== '') && digits) {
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

  const formatCountdown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <>
      <div className="phone-auth">
        {step === 'phone' && (
          <form onSubmit={handlePhoneSubmit} className="auth-form">
            <h3 className="auth-title">ورود با شماره موبایل</h3>
            <p className="auth-description">
              برای خرید و دریافت اشتراک، لطفاً شماره موبایل خود را وارد کنید
            </p>

            <div className="input-group">
              <label htmlFor="phone" className="input-label">
                شماره موبایل
              </label>
              <div className="phone-input-wrapper">
                <input
                  id="phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    setCanonicalPhone('');
                    setError('');
                  }}
                  placeholder="09123456789"
                  className={`phone-input ${error ? 'error' : ''}`}
                  maxLength={16}
                  inputMode="tel"
                  autoComplete="tel"
                  disabled={isLoading}
                  autoFocus
                />
                <div className="phone-prefix">+۹۸</div>
              </div>
              {error && <span className="error-message">{error}</span>}
            </div>

            <button
              type="submit"
              className="submit-button"
              disabled={isLoading || !normalizeIranianPhone(phoneNumber)}
            >
              {isLoading ? (
                <span className="loading-spinner"></span>
              ) : (
                <>
                  <span>ارسال کد تأیید</span>
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M4 10H16M16 10L11 5M16 10L11 15"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </>
              )}
            </button>

            <p className="privacy-note">
              با ورود به سایت، شما{' '}
              <a href={ROUTES.terms}>قوانین و مقررات</a> استفاده از سرویس‌های فلوکسو و{' '}
              <a href={ROUTES.privacy}>قوانین حریم خصوصی</a> آن را می‌پذیرید
            </p>
          </form>
        )}

        {step === 'otp' && (
          <div className="otp-form">
            <button className="back-link" type="button" onClick={handleEditPhone} disabled={isLoading}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path
                  d="M12 4L6 10L12 16"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              ویرایش شماره موبایل
            </button>

            <h3 className="auth-title">کد تأیید را وارد کنید</h3>
            <p className="auth-description">
              کد تأیید ۵ رقمی به شماره{' '}
              <strong>{canonicalPhone || phoneNumber}</strong> ارسال شد
            </p>

            <div className="otp-inputs" onPaste={handleOtpPaste}>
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
                  disabled={isLoading}
                />
              ))}
            </div>

            {error && <span className="error-message centered">{error}</span>}

            {countdown > 0 ? (
              <p className="resend-timer">
                ارسال مجدد کد تا {formatCountdown(countdown)}
              </p>
            ) : (
              <button className="resend-button" onClick={handleResendOtp} disabled={isLoading}>
                ارسال مجدد کد تأیید
              </button>
            )}

            {isLoading && (
              <div className="verifying-message">
                <span className="loading-spinner small"></span>
                در حال تأیید کد...
              </div>
            )}
          </div>
        )}
      </div>

      <style jsx>{`
        .phone-auth {
          width: 100%;
        }

        .auth-form,
        .otp-form {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .back-link {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 8px 16px;
          background: transparent;
          border: none;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
          cursor: pointer;
          border-radius: 0.75rem;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
          width: fit-content;
        }

        .back-link:hover {
          background: #f5f5f7;
          color: #0071e3;
        }

        .auth-title {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1.25rem;
          font-weight: 700;
          color: #1d1d1f;
          margin: 0;
          text-align: center;
        }

        .auth-description {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
          text-align: center;
          line-height: 1.6;
          margin: 0;
        }

        .auth-description strong {
          color: #0071e3;
          font-weight: 600;
        }

        .input-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .input-label {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          font-weight: 500;
          color: #1d1d1f;
        }

        .phone-input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .phone-input {
          flex: 1;
          padding: 14px 16px;
          padding-left: 60px;
          font-family: "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 1.125rem;
          color: #1d1d1f;
          background: #fafafa;
          border: 2px solid #e8e8ed;
          border-radius: 1rem;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
          direction: ltr;
          text-align: left;
        }

        .phone-input:focus {
          outline: none;
          border-color: #0071e3;
          background: white;
        }

        .phone-input.error {
          border-color: #ef4444;
        }

        .phone-input:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .phone-prefix {
          position: absolute;
          left: 16px;
          font-family: "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 1rem;
          color: #b0b0b5;
          pointer-events: none;
        }

        .error-message {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.75rem;
          color: #ef4444;
        }

        .error-message.centered {
          text-align: center;
        }

        .submit-button {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          padding: 16px;
          background: #0071e3;
          color: white;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 1rem;
          font-weight: 600;
          border: none;
          border-radius: 1rem;
          cursor: pointer;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
          min-height: 44pt;
        }

        .submit-button:hover:not(:disabled) {
          background: #006edb;
          transform: translateY(-2px);
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        }

        .submit-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .privacy-note {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.75rem;
          color: #b0b0b5;
          text-align: center;
          line-height: 1.6;
          margin: 0;
        }

        .privacy-note a {
          color: #0071e3;
          text-decoration: none;
        }

        .privacy-note a:hover {
          text-decoration: underline;
        }

        /* OTP Inputs */
        .otp-inputs {
          display: flex;
          gap: 0.75rem;
          justify-content: center;
          direction: ltr;
        }

        .otp-input {
          width: 48px;
          height: 56px;
          font-family: "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 1.5rem;
          font-weight: 700;
          color: #1d1d1f;
          text-align: center;
          background: #fafafa;
          border: 2px solid #e8e8ed;
          border-radius: 1rem;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
        }

        .otp-input:focus {
          outline: none;
          border-color: #0071e3;
          background: white;
          transform: scale(1.05);
        }

        .otp-input:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .resend-timer {
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
          text-align: center;
          margin: 0;
        }

        .resend-button {
          padding: 12px 24px;
          background: transparent;
          border: 1px solid #d2d2d7;
          border-radius: 0.75rem;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #0071e3;
          cursor: pointer;
          transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
          align-self: center;
        }

        .resend-button:hover:not(:disabled) {
          background: #0071e310;
          border-color: #0071e3;
        }

        .resend-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .verifying-message {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          font-family: "Estedad", "IRANYekan", system-ui, sans-serif;
          font-size: 0.875rem;
          color: #86868b;
        }

        .loading-spinner {
          display: inline-block;
          width: 20px;
          height: 20px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
        }

        .loading-spinner.small {
          width: 16px;
          height: 16px;
          border-color: #d2d2d7;
          border-top-color: #0071e3;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        /* Mobile */
        @media (max-width: 768px) {
          .otp-input {
            width: 40px;
            height: 48px;
            font-size: 1.25rem;
          }

          .otp-inputs {
            gap: 0.5rem;
          }
        }
      `}</style>
    </>
  );
};

export default PhoneAuth;
