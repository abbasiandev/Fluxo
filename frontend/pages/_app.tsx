import { useEffect } from "react";
import type { AppProps } from "next/app";
import Head from "next/head";
import { useRouter } from "next/router";
import { asset } from "@/lib/assets";
import { AuthProvider } from "@/context/AuthContext";
import { FloatingSupport } from "@/components/Layout/FloatingSupport";
import { LivePrices } from "@/components/LivePrices";
import { RouteProgressBar } from "@/components/Layout/RouteProgressBar";
import { BUSINESS_PROFILE, SITE_URL } from "@/lib/constants";
import { useReportWebVitals } from "next/web-vitals";
import { reportInteraction, initTelemetry } from "@/lib/telemetry";
import "@/styles/globals.css";
import "@/styles/rive-redesign.css";

const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: `${BUSINESS_PROFILE.brandNameFa} | ${BUSINESS_PROFILE.brandNameEn}`,
  alternateName: BUSINESS_PROFILE.brandNameEn,
  url: SITE_URL,
  email: BUSINESS_PROFILE.email,
  sameAs: [BUSINESS_PROFILE.telegramUrl],
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer support",
      telephone: BUSINESS_PROFILE.phoneE164,
      email: BUSINESS_PROFILE.email,
      url: `${SITE_URL}/contact/`,
      availableLanguage: ["fa", "en"],
      areaServed: "IR",
    },
  ],
};

export default function App({ Component, pageProps }: AppProps) {
  useReportWebVitals(reportInteraction);
  const router = useRouter();
  const pricePage = ["/", "/products", "/products/[slug]"].includes(router.pathname);
  useEffect(() => {
    (window as Window & { __FLUXO_HYDRATED__?: boolean }).__FLUXO_HYDRATED__ = true;
  }, []);
  const rawPath = (router.asPath || "/").split("#")[0].split("?")[0];
  const normalizedPath = rawPath === "/" ? "/" : `${rawPath.replace(/\/+$/, "")}/`;
  const canonicalUrl = `${SITE_URL}${normalizedPath}`;

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    return initTelemetry(router);
  }, [router]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    const cleanup = () => {
      if (cancelled) return;
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          registrations.forEach((reg) => {
            reg.unregister().catch(() => undefined);
          });
        })
        .catch(() => undefined);
      if ("caches" in window && typeof caches.keys === "function") {
        caches
          .keys()
          .then((keys) => {
            keys
              .filter((key) => /^fluxo-/.test(key))
              .forEach((key) => {
                caches.delete(key).catch(() => undefined);
              });
          })
          .catch(() => undefined);
      }
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timerId: number | undefined;
    if (typeof w.requestIdleCallback === "function") {
      idleId = w.requestIdleCallback(cleanup, { timeout: 2000 });
    } else {
      timerId = window.setTimeout(cleanup, 1200);
    }
    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof w.cancelIdleCallback === "function") {
        w.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  return (
    <>
      <Head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />

        <title>فلوکسو — انتخاب هوشمند اکانت AI، ساده، شفاف و مطمئن</title>
        <meta
          name="description"
          content="نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی هوش مصنوعی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید."
        />
        <meta
          name="keywords"
          content="خرید اکانت هوش مصنوعی, مقایسه اکانت AI, ChatGPT, Gemini, Cursor, Grok, Leonardo AI"
        />
        <meta name="author" content="فلوکسو" />
        <link rel="canonical" href={canonicalUrl} key="canonical" />

        {/* Open Graph tags */}
        <meta property="og:title" content="فلوکسو — انتخاب هوشمند اکانت AI، ساده، شفاف و مطمئن" key="og:title" />
        <meta
          property="og:description"
          content="نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید."
          key="og:description"
        />
        <meta property="og:type" content="website" key="og:type" />
        <meta property="og:url" content={canonicalUrl} key="og:url" />
        <meta property="og:locale" content="fa_IR" />
        <meta property="og:site_name" content="فلوکسو | Fluxo" />

        {/* Twitter Card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="فلوکسو — انتخاب هوشمند اکانت AI" />
        <meta
          name="twitter:description"
          content="نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید."
        />

        {/* Theme Color for mobile browsers */}
        <meta name="theme-color" content="#070a0d" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#faf9f5" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#070a0d" />

        {/* Favicon */}
        <link rel="icon" type="image/svg+xml" href={asset("/favicon.svg")} />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_LD) }}
        />
      </Head>

      <RouteProgressBar />
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <AuthProvider>
        <div className="route-content-layer">
          <LivePrices active={pricePage}>
            <Component {...pageProps} />
          </LivePrices>
        </div>
        <FloatingSupport />
      </AuthProvider>
    </>
  );
}
