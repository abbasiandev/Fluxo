import { Amount } from '@/components/LivePrices';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { DeferredImg } from '@/components/DeferredImg';
import { ENAMAD_VERIFY_URL } from '@/lib/constants';
import type { SceneState } from './OrbitalScene';

const HeroAtmosphere = dynamic(() => import('./HeroAtmosphere'), { ssr: false });
const OrbitalScene = dynamic(() => import('./OrbitalScene'), { ssr: false });

export default function WebGLHero({ featuredProducts = [] }: { featuredProducts?: Product[] }) {
  const heroRef = useRef<HTMLElement>(null);
  const [sceneState, setSceneState] = useState<SceneState>({ active: false, supported: true, ready: false });
  const [shouldLoadAtmosphere, setShouldLoadAtmosphere] = useState(false);
  const [atmosphereReady, setAtmosphereReady] = useState(false);
  const [shouldLoad3D, setShouldLoad3D] = useState(false);
  const [heroPaused, setHeroPaused] = useState(false);
  const handleStateChange = useCallback((state: SceneState) => setSceneState(state), []);
  const handleAtmosphereReady = useCallback(() => setAtmosphereReady(true), []);

  useEffect(() => {
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    const eff = connection?.effectiveType;
    if (process.env.NEXT_PUBLIC_DISABLE_WEBGL === '1' || connection?.saveData) {
      return;
    }

    const isDesktopFine =
      window.innerWidth >= 1024 && window.matchMedia('(pointer: fine)').matches;

    let cancelled = false;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let rafId: number | undefined;
    let idleId: number | undefined;
    let timerId: number | undefined;
    let waitingForLoad = false;

    const scheduleIdle = (cb: () => void, timeout: number, fallbackMs: number) => {
      if (typeof w.requestIdleCallback === 'function') {
        idleId = w.requestIdleCallback(() => {
          if (!cancelled) cb();
        }, { timeout });
      } else {
        timerId = window.setTimeout(() => {
          if (!cancelled) cb();
        }, fallbackMs);
      }
    };

    const startDesktop = () => {
      if (cancelled) return;
      scheduleIdle(() => {
        setShouldLoadAtmosphere(true);
        setShouldLoad3D(true);
      }, 400, 80);
    };

    const startMobile3D = () => {
      if (cancelled) return;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        scheduleIdle(() => setShouldLoad3D(true), 1400, 100);
      }, 600);
    };

    if (isDesktopFine) {
      if (document.readyState === 'complete') {
        startDesktop();
      } else {
        waitingForLoad = true;
        window.addEventListener('load', startDesktop, { once: true });
        timerId = window.setTimeout(startDesktop, 1500);
      }
    } else if (eff !== 'slow-2g' && eff !== '2g') {
      // Keep mobile LCP/hydration completely uncontested; mount OrbitalScene after load settles.
      if (document.readyState === 'complete') {
        timerId = window.setTimeout(() => {
          if (!cancelled) scheduleIdle(() => setShouldLoad3D(true), 1400, 100);
        }, 600);
      } else {
        waitingForLoad = true;
        window.addEventListener('load', startMobile3D, { once: true });
      }
    }

    return () => {
      cancelled = true;
      if (rafId !== undefined) window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
      if (waitingForLoad) {
        window.removeEventListener('load', startDesktop);
        window.removeEventListener('load', startMobile3D);
      }
      if (idleId !== undefined && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
    };
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    let inView = true;
    let tabVisible = !document.hidden;
    const sync = () => setHeroPaused(!inView || !tabVisible);
    const observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              sync();
            },
            { rootMargin: '80px' },
          )
        : undefined;
    if (observer) observer.observe(el);
    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      sync();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <section
      ref={heroRef}
      id="home"
      className={`flash-hero ${sceneState.supported && sceneState.ready ? 'webgl-ready' : 'webgl-fallback'}${heroPaused ? ' hero-offscreen' : ''}`}
      aria-labelledby="hero-title"
    >
      <div className={`hero-atmosphere ${atmosphereReady ? 'is-webgl-live' : ''}`} aria-hidden="true">
        <span className="hero-light-bloom hero-light-warm" />
        <span className="hero-light-bloom hero-light-cool" />
        {shouldLoadAtmosphere && <HeroAtmosphere onReady={handleAtmosphereReady} />}
        <span className="hero-edge-vignette" />
      </div>
      {shouldLoad3D && <OrbitalScene onStateChange={handleStateChange} />}
      <div className="flash-hero-content">
        <div className="flash-kicker"><span dir="ltr">FLUXO</span> / انتخاب هوشمند اکانت <span dir="ltr">AI</span></div>
        <h1 id="hero-title">انتخاب هوشمند اکانت <span dir="ltr">AI</span>،<br /><span>ساده، شفاف و مطمئن.</span></h1>
        <p>نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید.</p>
        <div className="flash-actions hero-cta-group">
          <a href="#need-finder" className="flash-button primary">شروع انتخاب سریع (۳۰ ثانیه) <span aria-hidden="true">↙</span></a>
          <a href="#products" className="flash-button secondary">مشاهده همه اکانت‌ها</a>
        </div>
        <div className="hero-trust-strip" aria-label="مزیت‌های خرید از فلوکسو">
          <a href={ENAMAD_VERIFY_URL} referrerPolicy="origin" target="_blank" className="hero-trust-link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            دارای اینماد رسمی <span aria-hidden="true">↗</span>
          </a>
          <span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            فعال‌سازی پس از هماهنگی
          </span>
          <span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M9 12l2 2 4-4" />
              <circle cx="12" cy="12" r="9" />
            </svg>
            ضمانت بازگشت وجه تا فعال‌سازی
          </span>
          <span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M4 17l5-5 4 4 7-8" />
              <path d="M16 8h4v4" />
            </svg>
            نرخ شفاف روز دلار
          </span>
        </div>
        {featuredProducts.length > 0 && (
          <div className="hero-quick-picks" aria-label="پرفروش‌ترین اکانت‌ها">
            <span className="hero-quick-label">دسترسی سریع به پرفروش‌ها:</span>
            <div className="hero-quick-list">
              {featuredProducts.map((item) => (
                <Link key={item.id} href={`/products/${item.slug}`} prefetch={false} className="hero-quick-chip">
                  <DeferredImg src={asset(item.brandLogoPath)} width={22} height={22} alt="" eagerAfterLoad />
                  <strong dir="ltr">{item.nameEn}</strong>
                  <span><Amount value={item.price} slug={item.slug} /> تومان</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flash-corner top">FLUXO / ۰۱</div>
      <div className="flash-corner bottom">جریان انتخاب را دنبال کنید <span aria-hidden="true">↓</span></div>
      <span className="sr-only">
        {atmosphereReady || (sceneState.supported && sceneState.ready)
          ? 'پس‌زمینه نوری طبیعی فعال است'
          : 'پس‌زمینه گرافیکی فعال است'}
      </span>
    </section>
  );
}

export { WebGLHero };
