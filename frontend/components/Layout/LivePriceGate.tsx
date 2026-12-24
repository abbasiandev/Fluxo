import React, { useEffect, useState } from "react";
import { waitForInitialLivePrices } from "@/lib/live-prices";

export const LivePriceGate: React.FC = () => {
  const [phase, setPhase] = useState<"loading" | "fading" | "done">("loading");

  useEffect(() => {
    let active = true;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    let fadeTimer: number | undefined;
    let rafId: number | undefined;

    waitForInitialLivePrices(4500).finally(() => {
      if (!active) return;
      rafId = window.requestAnimationFrame(() => {
        if (!active) return;
        setPhase("fading");
        fadeTimer = window.setTimeout(() => {
          if (!active) return;
          document.documentElement.style.overflow = prevOverflow;
          setPhase("done");
        }, 240);
      });
    });

    return () => {
      active = false;
      document.documentElement.style.overflow = prevOverflow;
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
      if (rafId !== undefined) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      className={`live-price-gate${phase === "fading" ? " is-fading" : ""}`}
      role="status"
      aria-live="polite"
      aria-busy={phase === "loading"}
    >
      <div className="live-price-card" dir="rtl">
        <div className="live-price-spinner" aria-hidden="true" />
        <p className="live-price-title">در حال بروز رسانی قیمت</p>
        <p className="live-price-sub">دریافت نرخ لحظه‌ای دلار و آماده‌سازی کاتالوگ...</p>
        <div className="live-price-track" aria-hidden="true">
          <div className="live-price-bar" />
        </div>
      </div>

      <style jsx>{`
        .live-price-gate {
          position: fixed;
          inset: 0;
          z-index: 99999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: radial-gradient(circle at 50% 42%, #0c172b 0%, #060913 74%);
          opacity: 1;
          transition: opacity 0.24s ease;
        }
        .live-price-gate.is-fading {
          opacity: 0;
          pointer-events: none;
        }
        .live-price-card {
          width: min(380px, calc(100vw - 36px));
          padding: 32px 28px 28px;
          border-radius: 26px;
          background: rgba(15, 23, 42, 0.62);
          border: 1px solid rgba(45, 212, 191, 0.34);
          backdrop-filter: blur(22px) saturate(160%);
          -webkit-backdrop-filter: blur(22px) saturate(160%);
          box-shadow:
            0 28px 80px rgba(0, 0, 0, 0.58),
            0 0 48px rgba(45, 212, 191, 0.14),
            inset 0 1px 0 rgba(255, 255, 255, 0.16);
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 12px;
        }
        .live-price-spinner {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 3px solid rgba(45, 212, 191, 0.18);
          border-top-color: #2dd4bf;
          border-right-color: #38bdf8;
          animation: lpg-spin 0.85s linear infinite;
          margin-bottom: 4px;
        }
        .live-price-title {
          margin: 0;
          font-family: var(--site-body, "Vazirmatn", system-ui, sans-serif);
          font-size: 20px;
          font-weight: 800;
          color: #f8fafc;
          letter-spacing: -0.01em;
        }
        .live-price-sub {
          margin: 0;
          font-family: var(--site-body, "Vazirmatn", system-ui, sans-serif);
          font-size: 13px;
          line-height: 1.7;
          color: #94a3b8;
        }
        .live-price-track {
          width: 100%;
          height: 4px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.08);
          overflow: hidden;
          margin-top: 8px;
        }
        .live-price-bar {
          width: 42%;
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #2dd4bf, #38bdf8);
          animation: lpg-slide 1.25s ease-in-out infinite;
        }
        @keyframes lpg-spin {
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes lpg-slide {
          0% {
            transform: translateX(150%);
          }
          50% {
            transform: translateX(-20%);
          }
          100% {
            transform: translateX(-160%);
          }
        }
      `}</style>
    </div>
  );
};
