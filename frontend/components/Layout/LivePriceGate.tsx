export function LivePriceGate({
  status,
  retry,
  onDismiss,
}: {
  status: 'loading' | 'fallback';
  retry: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      id="fluxo-live-price-gate"
      className="live-price-toast-wrap"
      role="status"
      aria-live="polite"
      aria-busy={status === 'loading'}
    >
      <div className="live-price-pill" dir="rtl">
        {status === 'loading' ? (
          <>
            <span className="live-price-spinner" aria-hidden="true" />
            <span className="live-price-text">در حال به‌روزرسانی قیمت روز…</span>
          </>
        ) : (
          <>
            <span className="live-price-dot" aria-hidden="true" />
            <span className="live-price-text">قیمت‌های پایه نمایش داده شد</span>
            <button type="button" className="live-price-action" onClick={retry}>
              به‌روزرسانی
            </button>
            <button
              type="button"
              className="live-price-close"
              onClick={onDismiss}
              aria-label="بستن اعلان"
            >
              ×
            </button>
          </>
        )}
      </div>

      <style jsx>{`
        .live-price-toast-wrap {
          position: fixed;
          inset-inline: 16px;
          inset-block-end: 18px;
          z-index: 60;
          pointer-events: none;
          display: flex;
          justify-content: center;
        }
        .live-price-pill {
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          max-width: min(420px, calc(100vw - 24px));
          padding: 10px 14px;
          border-radius: 999px;
          background: linear-gradient(
            145deg,
            rgba(18, 24, 38, 0.72) 0%,
            rgba(15, 23, 42, 0.62) 60%,
            rgba(45, 212, 191, 0.16) 100%
          );
          border: 1px solid rgba(255, 255, 255, 0.22);
          backdrop-filter: blur(20px) saturate(180%);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
          box-shadow:
            0 12px 32px rgba(0, 0, 0, 0.28),
            inset 0 1px 0 rgba(255, 255, 255, 0.24);
          color: #f8fafc;
          font-family: var(--site-body, 'Vazirmatn', system-ui, sans-serif);
          font-size: 13px;
          font-weight: 600;
          line-height: 1.4;
        }
        :global([data-theme='light']) .live-price-pill {
          background: linear-gradient(
            145deg,
            rgba(255, 255, 255, 0.84) 0%,
            rgba(241, 245, 249, 0.74) 60%,
            rgba(45, 212, 191, 0.16) 100%
          );
          border: 1px solid rgba(15, 23, 42, 0.14);
          box-shadow:
            0 10px 28px rgba(15, 23, 42, 0.12),
            inset 0 1px 0 rgba(255, 255, 255, 0.9);
          color: #0f172a;
        }
        .live-price-spinner {
          flex-shrink: 0;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid rgba(255, 255, 255, 0.24);
          border-top-color: #2dd4bf;
          border-right-color: #38bdf8;
          animation: lpg-spin 0.8s linear infinite;
        }
        :global([data-theme='light']) .live-price-spinner {
          border-color: rgba(15, 23, 42, 0.16);
          border-top-color: #0d9488;
          border-right-color: #0284c7;
        }
        .live-price-dot {
          flex-shrink: 0;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #fbbf24;
          box-shadow: 0 0 8px rgba(251, 191, 36, 0.65);
        }
        .live-price-text {
          white-space: nowrap;
        }
        .live-price-action {
          border: 1px solid rgba(45, 212, 191, 0.45);
          background: rgba(45, 212, 191, 0.18);
          color: #5eead4;
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s ease;
        }
        .live-price-action:hover {
          background: rgba(45, 212, 191, 0.3);
        }
        :global([data-theme='light']) .live-price-action {
          color: #0f766e;
          border-color: rgba(13, 148, 136, 0.4);
          background: rgba(13, 148, 136, 0.12);
        }
        .live-price-close {
          border: none;
          background: transparent;
          color: inherit;
          opacity: 0.72;
          font-size: 18px;
          line-height: 1;
          padding: 0 2px;
          cursor: pointer;
        }
        .live-price-close:hover {
          opacity: 1;
        }
        @keyframes lpg-spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
