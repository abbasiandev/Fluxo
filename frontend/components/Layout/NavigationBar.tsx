import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';
import type { Product } from '@/data/products';
import { asset } from '@/lib/assets';
import { fetchPrices } from '@/lib/live-prices';

const links = [
  { href: '/', section: 'home', label: 'خانه' },
  { href: '/products', section: 'products', label: 'کاتالوگ اکانت‌ها' },
  { href: '/blog', section: 'articles', label: 'راهنمای انتخاب' },
  { href: '/contact', section: 'support', label: 'پشتیبانی' },
];

export function NavigationBar() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [searchPrices, setSearchPrices] = useState<Record<string, number>>({});
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [light, setLight] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const prefetchRoute = useCallback(
    (href: string) => {
      if (!href.startsWith('/')) return;
      const cleanPath = href.split('#')[0].split('?')[0];
      if (!cleanPath || cleanPath === router.pathname) return;
      router.prefetch(cleanPath).catch(() => undefined);
    },
    [router],
  );

  useEffect(() => {
    setLight(document.documentElement.dataset.theme === 'light');
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    if (!liveLoaded) {
      setLiveLoaded(true);
      setCatalogLoading(true);
      import('@/data/products')
        .then((mod) => {
          setCatalog(mod.products);
          setCatalogLoading(false);
          fetchPrices().then(setSearchPrices);
        })
        .catch(() => {
          setCatalogLoading(false);
        });
    }
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [searchOpen, liveLoaded]);

  useEffect(() => {
    if (router.pathname !== '/') return;

    const updateActiveSection = () => {
      const marker = window.scrollY + Math.min(window.innerHeight * 0.35, 280);
      let nextSection = 'home';

      links.forEach((link) => {
        if (link.section === 'support' || link.section === 'articles') return;
        const section = document.getElementById(link.section);
        if (section && section.offsetTop <= marker) nextSection = link.section;
      });

      setActiveSection(nextSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', updateActiveSection, { passive: true });
    window.addEventListener('resize', updateActiveSection);
    return () => {
      window.removeEventListener('scroll', updateActiveSection);
      window.removeEventListener('resize', updateActiveSection);
    };
  }, [router.pathname]);

  useEffect(() => {
    const close = () => {
      setOpen(false);
      setSearchOpen(false);
    };
    router.events.on('routeChangeStart', close);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (event.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
        } else if (open) {
          setOpen(false);
          toggleRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      router.events.off('routeChangeStart', close);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, searchOpen, router.events]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase();
    if (!q) {
      return catalog.filter((item) => item.popular).slice(0, 6);
    }
    return catalog
      .filter((item) =>
        `${item.name} ${item.nameEn} ${item.slug} ${item.description}`.toLocaleLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [catalog, searchQuery]);

  const toggleTheme = () => {
    const next = !light;
    setLight(next);
    document.documentElement.dataset.theme = next ? 'light' : 'dark';
    try {
      localStorage.setItem('fluxo-theme', next ? 'light' : 'dark');
    } catch {
      /* Theme still works without storage. */
    }
  };

  const isRouteActive = (href: string) =>
    router.pathname === href || (href !== '/' && router.pathname.startsWith(`${href}/`));

  const linkHref = (link: (typeof links)[number]) => {
    if (link.section === 'articles' || link.section === 'support') return link.href;
    return router.pathname === '/' ? `#${link.section}` : link.href;
  };

  const isLinkActive = (link: (typeof links)[number]) =>
    router.pathname === '/' ? activeSection === link.section : isRouteActive(link.href);

  const accountHref = user ? '/account' : '/login-phone';

  return (
    <>
      <header className="site-header">
        <nav className="site-nav" aria-label="ناوبری اصلی">
          <Link
            href="/"
            prefetch={false}
            className="site-wordmark"
            aria-label="فلوکسو، صفحه اصلی"
            onPointerEnter={() => prefetchRoute('/')}
            onTouchStart={() => prefetchRoute('/')}
          >
            <span className="wordmark-symbol" aria-hidden="true">F<span>.</span></span>
            <span>فلوکسو</span>
          </Link>
          <div className="site-nav-links">
            {links.map((link) => {
              const active = isLinkActive(link);
              const href = linkHref(link);
              return (
                <Link
                  key={link.href}
                  href={href}
                  prefetch={false}
                  className={active ? 'is-active' : undefined}
                  aria-current={active ? 'location' : undefined}
                  onPointerEnter={() => prefetchRoute(href)}
                  onTouchStart={() => prefetchRoute(href)}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
          <div className="site-nav-actions">
            <button
              type="button"
              className="site-icon-button"
              onClick={() => setSearchOpen(true)}
              aria-label="جست‌وجوی اکانت"
              title="جست‌وجوی سریع (Ctrl+K)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
            </button>
            <Link
              className="site-icon-button nav-account-icon"
              href={user ? '/account' : '/account#track'}
              prefetch={false}
              aria-label={user ? 'حساب کاربری' : 'پیگیری سفارش و حساب کاربری'}
              title={user ? 'حساب کاربری' : 'پیگیری سفارش'}
              onPointerEnter={() => prefetchRoute('/account')}
              onTouchStart={() => prefetchRoute('/account')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20c1.5-3.5 4.2-5 7-5s5.5 1.5 7 5" />
              </svg>
            </Link>
            <Link
              className="nav-account"
              href={accountHref}
              prefetch={false}
              onPointerEnter={() => prefetchRoute(accountHref)}
              onTouchStart={() => prefetchRoute(accountHref)}
            >
              {user ? 'حساب کاربری' : 'ورود / پیگیری'}
            </Link>
            <button
              type="button"
              className="site-icon-button"
              onClick={toggleTheme}
              aria-label={light ? 'فعال‌کردن پوسته تاریک' : 'فعال‌کردن پوسته روشن'}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
              </svg>
            </button>
            <button
              ref={toggleRef}
              type="button"
              className="site-icon-button menu-toggle"
              aria-label={open ? 'بستن منو' : 'بازکردن منو'}
              aria-controls="site-mobile-menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d={open ? 'M6 6l12 12M6 18L18 6' : 'M4 8h16M4 16h16'} />
              </svg>
            </button>
          </div>
          <div id="site-mobile-menu" className="site-mobile-menu" hidden={!open}>
            {links.map((link) => {
              const active = isLinkActive(link);
              const href = linkHref(link);
              return (
                <Link
                  key={link.href}
                  href={href}
                  prefetch={false}
                  className={active ? 'is-active' : undefined}
                  aria-current={active ? 'location' : undefined}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link href="/account#track" prefetch={false} onClick={() => setOpen(false)}>پیگیری سفارش با کد</Link>
            <Link href={accountHref} prefetch={false} onClick={() => setOpen(false)}>
              {user ? 'حساب کاربری' : 'ورود / عضویت با شماره موبایل'}
            </Link>
          </div>
        </nav>
      </header>

      {searchOpen && (
        <div
          className="quick-search-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="جست‌وجوی سریع اکانت"
          onClick={() => setSearchOpen(false)}
        >
          <div className="quick-search-modal" dir="rtl" onClick={(event) => event.stopPropagation()}>
            <div className="quick-search-head">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="نام ابزار را بنویسید (مثلاً ChatGPT، Cursor، Gemini)..."
                aria-label="نام ابزار برای جست‌وجو"
              />
              <button type="button" className="quick-search-close" onClick={() => setSearchOpen(false)} aria-label="بستن جست‌وجو">
                ×
              </button>
            </div>
            <div className="quick-search-results">
              <span className="quick-search-label">
                {searchQuery.trim() ? 'نتایج جست‌وجو' : 'محبوب‌ترین اکانت‌ها'}
              </span>
              {catalogLoading ? (
                <div className="quick-search-empty">
                  <p>در حال آماده‌سازی فهرست اکانت‌ها...</p>
                </div>
              ) : searchResults.length > 0 ? (
                <ul>
                  {searchResults.map((item) => (
                    <li key={item.id}>
                      <Link href={`/products/${item.slug}`} prefetch={false} onClick={() => setSearchOpen(false)}>
                        <div className="quick-search-item-main">
                          <img src={asset(item.brandLogoPath)} width="36" height="36" alt="" loading="lazy" />
                          <div>
                            <strong>{item.name}</strong>
                            <span dir="ltr">{item.nameEn}</span>
                          </div>
                        </div>
                        <span className="quick-search-price">
                          {searchPrices[item.slug] ? searchPrices[item.slug].toLocaleString('fa-IR') + ' تومان' : 'مشاهده قیمت'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="quick-search-empty">
                  <p>اکانتی با «{searchQuery}» پیدا نشد.</p>
                  <Link href="/contact?intent=request" prefetch={false} className="text-link" onClick={() => setSearchOpen(false)}>
                    درخواست تهیه این ابزار <span aria-hidden="true">←</span>
                  </Link>
                </div>
              )}
            </div>
            <div className="quick-search-foot">
              <Link href="/products" prefetch={false} onClick={() => setSearchOpen(false)}>مشاهده کل کاتالوگ ←</Link>
              <Link href="/contact?intent=request" prefetch={false} onClick={() => setSearchOpen(false)}>درخواست ابزار ناموجود ←</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default NavigationBar;
