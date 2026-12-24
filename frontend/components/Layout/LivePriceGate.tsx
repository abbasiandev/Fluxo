import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { waitForInitialLivePrices } from "@/lib/live-prices";

interface FluxoGateWindow extends Window {
  __FLUXO_HYDRATED__?: boolean;
  __FLUXO_GATE_DISMISSED__?: boolean;
  __FLUXO_CLEAR_GATE_TIMER__?: () => void;
  __FLUXO_DISMISS_GATE__?: () => void;
}

const PRICE_GATE_ROUTES = new Set(["/", "/products", "/products/[slug]"]);

export const LivePriceGate: React.FC = () => {
  const router = useRouter();
  const isPricePage = PRICE_GATE_ROUTES.has(router.pathname);
  const [phase, setPhase] = useState<"loading" | "fading" | "done">(
    isPricePage ? "loading" : "done",
  );

  useEffect(() => {
    const win = window as FluxoGateWindow;
    win.__FLUXO_HYDRATED__ = true;

    if (!isPricePage || win.__FLUXO_GATE_DISMISSED__) {
      win.__FLUXO_CLEAR_GATE_TIMER__?.();
      setPhase("done");
      return;
    }

    try {
      const warmAt = Number(window.sessionStorage.getItem("fluxo_prices_warm") || "0");
      if (warmAt > 0 && Date.now() - warmAt < 60000) {
        win.__FLUXO_CLEAR_GATE_TIMER__?.();
        win.__FLUXO_GATE_DISMISSED__ = true;
        setPhase("done");
        return;
      }
    } catch {
      /* sessionStorage optional */
    }

    let active = true;
    let fadeTimer: number | undefined;
    let rafId: number | undefined;

    waitForInitialLivePrices(2400).then((prices) => {
      if (prices && Object.keys(prices).length > 0) {
        try {
          window.sessionStorage.setItem("fluxo_prices_warm", String(Date.now()));
        } catch {
          /* sessionStorage optional */
        }
      }
    }).finally(() => {
      if (!active) return;
      win.__FLUXO_CLEAR_GATE_TIMER__?.();
      win.__FLUXO_GATE_DISMISSED__ = true;
      rafId = window.requestAnimationFrame(() => {
        if (!active) return;
        setPhase("fading");
        fadeTimer = window.setTimeout(() => {
          if (!active) return;
          setPhase("done");
        }, 280);
      });
    });

    return () => {
      active = false;
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
      if (rafId !== undefined) window.cancelAnimationFrame(rafId);
    };
  }, [isPricePage]);

  if (!isPricePage || phase === "done") return null;

  return (
    <div
      id="fluxo-live-price-gate"
      className={`live-price-gate${phase === "fading" ? " is-fading" : ""}`}
      role="status"
      aria-live="polite"
      aria-busy={phase === "loading"}
    >
      <div className="live-price-card" dir="rtl">
        <div className="live-price-spinner" aria-hidden="true" />
        <p className="live-price-title">در حال بروز رسانی قیمت</p>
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
          background: rgba(8, 12, 22, 0.28);
          backdrop-filter: blur(10px) saturate(145%) !important;
          -webkit-backdrop-filter: blur(10px) saturate(145%) !important;
          overscroll-behavior: contain;
          opacity: 1;
          visibility: visible;
          transition:
            opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1),
            visibility 0.28s ease;
        }
        :global([data-theme="light"]) .live-price-gate {
          background: rgba(248, 250, 252, 0.34);
        }
        .live-price-gate.is-fading {
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
        }
        .live-price-card {
          position: relative;
          overflow: hidden;
          width: min(360px, calc(100vw - 36px));
          padding: 28px 26px 24px;
          border-radius: 28px;
          background: linear-gradient(
            145deg,
            rgba(255, 255, 255, 0.22) 0%,
            rgba(255, 255, 255, 0.08) 54%,
            rgba(45, 212, 191, 0.14) 100%
          );
          border: 1px solid rgba(255, 255, 255, 0.34);
          backdrop-filter: blur(26px) saturate(190%) !important;
          -webkit-backdrop-filter: blur(26px) saturate(190%) !important;
          box-shadow:
            0 24px 60px rgba(0, 0, 0, 0.32),
            inset 0 1.5px 1px rgba(255, 255, 255, 0.48),
            inset 0 -1px 1px rgba(45, 212, 191, 0.22);
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 10px;
        }
        .live-price-card::before {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: inherit;
          background: linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.26) 0%,
            rgba(255, 255, 255, 0.04) 36%,
            transparent 60%
          );
        }
        :global([data-theme="light"]) .live-price-card {
          background: linear-gradient(
            145deg,
            rgba(255, 255, 255, 0.68) 0%,
            rgba(255, 255, 255, 0.44) 60%,
            rgba(45, 212, 191, 0.14) 100%
          );
          border: 1px solid rgba(255, 255, 255, 0.78);
          box-shadow:
            0 20px 52px rgba(15, 23, 42, 0.14),
            inset 0 1.5px 1px rgba(255, 255, 255, 0.92),
            inset 0 -1px 1px rgba(15, 23, 42, 0.06);
        }
        .live-price-spinner {
          position: relative;
          z-index: 1;
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: 3px solid rgba(255, 255, 255, 0.22);
          border-top-color: #2dd4bf;
          border-right-color: #38bdf8;
          animation: lpg-spin 0.85s linear infinite;
          margin-bottom: 4px;
        }
        :global([data-theme="light"]) .live-price-spinner {
          border-color: rgba(15, 23, 42, 0.14);
          border-top-color: #0d9488;
          border-right-color: #0284c7;
        }
        .live-price-title {
          position: relative;
          z-index: 1;
          margin: 0;
          font-family: var(--site-body, "Vazirmatn", system-ui, sans-serif);
          font-size: 19px;
          font-weight: 800;
          color: #f8fafc;
          letter-spacing: -0.01em;
          text-shadow: 0 1px 12px rgba(0, 0, 0, 0.24);
        }
        :global([data-theme="light"]) .live-price-title {
          color: #0f172a;
          text-shadow: none;
        }
        .live-price-track {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 5px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.16);
          overflow: hidden;
          margin-top: 8px;
          box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.16);
        }
        :global([data-theme="light"]) .live-price-track {
          background: rgba(15, 23, 42, 0.1);
          box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08);
        }
        .live-price-bar {
          position: relative;
          width: 100%;
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #38bdf8, #2dd4bf, #5eead4);
          transform-origin: right center;
          transform: scaleX(0.08);
          animation: lpg-fill 2.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          overflow: hidden;
        }
        .live-price-bar::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.55) 50%,
            transparent 100%
          );
          animation: lpg-shimmer 1.15s linear infinite;
        }
        @keyframes lpg-spin {
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes lpg-fill {
          0% {
            transform: scaleX(0.08);
          }
          35% {
            transform: scaleX(0.56);
          }
          70% {
            transform: scaleX(0.82);
          }
          100% {
            transform: scaleX(0.94);
          }
        }
        @keyframes lpg-shimmer {
          0% {
            transform: translateX(100%);
          }
          100% {
            transform: translateX(-100%);
          }
        }
      `}</style>
    </div>
  );
};
