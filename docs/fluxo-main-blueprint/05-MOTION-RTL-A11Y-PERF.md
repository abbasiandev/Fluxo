# 05 — Motion, RTL/BiDi, Accessibility & Performance Architecture

Every animation, RTL detail, ARIA requirement, and performance optimization active on `fluxo.ir/` is documented here.

---

## 1. Motion Physics & Keyframe Catalog

| Animation Name | Target | Duration & Timing | Transform / Opacity |
|---|---|---|---|
| `fluxoCorePulse` | `.hero-orbit-core` | `5.5s ease-in-out infinite` | `scale(0.95) opacity(0.72)` ↔ `scale(1.08) opacity(1)` |
| `fluxoOrbitA` | `.hero-orbit-ring-a` | `18s linear infinite` | `rotate(-16deg) scale(1)` → `rotate(164deg) scale(1.04)` → `rotate(344deg) scale(1)` |
| `fluxoOrbitB` | `.hero-orbit-ring-b` | `24s linear infinite` | `rotate(22deg) scale(1.03)` → `rotate(-158deg) scale(0.96)` → `rotate(-338deg) scale(1.03)` |
| `live-amount-pulse` | `.live-amount.is-syncing` | `1.2s ease-in-out infinite` | `opacity: 0.52` ↔ `0.88` |
| `lpg-spin` | `.live-price-spinner` | `0.8s linear infinite` | `rotate(360deg)` |
| Progress fill | `.route-progress-bar.is-active` | `1.6s cubic-bezier(0.16, 1, 0.3, 1)` | `scaleX(0)` → `scaleX(0.82)` (`transform-origin: right center`) |
| Nav underline | `.site-nav-links a::after` | `0.2s` | `scaleX(0)` → `scaleX(1)` |
| Editorial CTA hover/active | `.site-button` | `0.2s` | hover `translateY(-2px)`, active `scale(.98)` |
| Hero primary CTA hover | `.flash-button.primary` | `0.2s` | hover `translateY(-3px)` + cyan glow shadow |
| Goal / Budget / Filter active | `.need-goal-btn`, pills | instant | `:active { transform: scale(0.97); }` |
| Card hover lift | `.need-pick-card`, `.catalog-card`, `.bundle-card` | `0.2s` | `translateY(-2px to -3px)` + border `var(--site-accent-text)` |
| Article card hover | `.article-card` / image | `0.22s` / `0.35s ease` | card `translateY(-4px)` / cover image `scale(1.04)` |
| Quick chip hover | `.hero-quick-chip` | `0.2s` | `translateY(-1px)` |

### Lifecycle Pausing & Mobile GPU Relief
1. **Hero offscreen pause:** `IntersectionObserver` (`rootMargin: '80px'`) + `document.visibilitychange` adds `.hero-offscreen` to `#home`:
   ```css
   .flash-hero.hero-offscreen .hero-orbit-core,
   .flash-hero.hero-offscreen .hero-orbit-ring {
     animation-play-state: paused;
   }
   ```
2. **Mobile & coarse-pointer GPU relief:**
   ```css
   @media (max-width: 1023px), (pointer: coarse) {
     .hero-orbit-ring { box-shadow: none; will-change: auto; }
     .hero-orbit-core { will-change: auto; }
     .site-header {
       backdrop-filter: none;
       -webkit-backdrop-filter: none;
       background: var(--site-bg);
     }
   }
   ```

### Mandatory `prefers-reduced-motion` Overrides
```css
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .rive-home *, .site-header *, .site-footer *, .catalog-card {
    animation: none !important;
    transition: none !important;
  }
  .hero-orbit-core,
  .hero-orbit-ring-a,
  .hero-orbit-ring-b {
    animation: none;
  }
  .catalog-card:hover,
  .rive-home .article-card:hover,
  .site-button:hover {
    transform: none;
  }
}
```
*(Ensure essential text and controls remain 100% visible with zero JS reveal dependency.)*

---

## 2. Persian RTL & Bi-Directional (BiDi) Rules

- **Document root:** `<html lang="fa" dir="rtl">`.
- **Logical CSS properties:** Prefer `padding-inline`, `margin-inline`, `margin-inline-start`, `inset-inline`, `border-inline-start` over hard-coded `left`/`right` so layout mirrors cleanly.
- **Explicit `dir="ltr"` isolation required on:**
  - Wordmark symbol (`F.`) and Latin kicker labels (`FLUXO`)
  - English product/brand names (`ChatGPT Plus`, `Cursor Pro`, etc.)
  - Domain names (`fluxo.ir`)
  - Email addresses (`support@...`)
  - Phone numbers (`09360220590`)
  - Tracking / coupon codes (`FLX-...`, `WELCOME5`)
  - Verification IDs (e.g., Enamad ID)
  - `<input type="tel">`, `<input type="email">`, coupon code `<input>`
- **Persian numerals & dates:**
  - Format prices/counts with `value.toLocaleString('fa-IR')`.
  - Format dates with `new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(date)`.
  - Use Persian digits in section indices (`۰۱`, `۰۲`, `۰۳`, `۰۴`).
- **RTL directional arrow convention (exact `fluxo.ir` usage):**
  - Forward / Next / View item in RTL: `←` (left-pointing arrow)
  - Primary Hero / Bundle anchor down-forward: `↙`
  - External link (new tab): `↗`
  - Catalog card action link: `↖`
  - Scroll down anchor: `↓`
- **Typography wrapping & overflow prevention:**
  - Display headings: `text-wrap: balance`.
  - Long Persian/English card titles: `overflow-wrap: anywhere`.
  - Grid/flex children holding mixed text: `min-width: 0`.
  - Article card truncation: `-webkit-line-clamp: 2` (title), `-webkit-line-clamp: 3` (excerpt).

---

## 3. Accessibility (A11y) Contract

- **Skip link:** First focusable element in `<body>`: `<a class="skip-link" href="#main-content">رفتن به محتوای اصلی</a>` — translated offscreen (`translateY(-160%)`) until `:focus`, styled in gold `#f4d548` with `#171713` ink and `border-radius: 8px`.
- **Landmarks:** One `<header>`, one `<nav aria-label="ناوبری اصلی">`, one `<main id="main-content" tabIndex={-1}>`, one `<footer>`.
- **Heading hierarchy:** Strictly **one `<h1>`** (`#hero-title` in Hero). Sections use `<h2>` (including SR-only `<h2 id="catalog-title">` where visual header sits inside component). Cards/steps/FAQs use `<h3>` or `<summary>`.
- **Focus ring:**
  ```css
  :focus-visible {
    outline: 3px solid var(--site-accent-text);
    outline-offset: 5px;
    box-shadow: none;
  }
  ```
  Catalog card applies `:focus-within` on `<article>` while suppressing the inner link outline so the whole card lights up uniformly.
- **ARIA widget contracts:**
  - Mobile menu toggle: `aria-expanded`, `aria-controls="site-mobile-menu"`; closed drawer carries HTML `hidden`.
  - Active nav link: `aria-current="location"`.
  - Goal buttons, budget pills, scope toggles, category filters, compare toggle: native `<button type="button">` with `aria-pressed={active}`.
  - Live result counts & recommendation area: `role="status"` / `aria-live="polite"`.
  - Modals (`QuickSearchModal`, `CompareModal`, `PurchaseModal`): `role="dialog" aria-modal="true"` with `aria-label` or `aria-labelledby`; Escape key and backdrop click close them.
  - Native `<details>` FAQ accordion requires zero JS ARIA plumbing.
  - Decorative icons/orbits/SVGs carry `aria-hidden="true"`; decorative logos next to text carry `alt=""`.
- **No nested interactive controls:** Product card compare button sits in sibling `.catalog-card-controls` OUTSIDE `<a class="catalog-card-link">`.
- **Touch targets:** Primary links/buttons/pills maintain `min-height: 44px` (`46px–54px` for CTAs/search); secondary micro pills/toggles are `38px–40px`.
- **Color contrast:** Light mode uses `--site-accent-text: #756000` (not `#f4d548`) against `#faf9f5` / `#ffffff` so accent text stays legible; dark ink `#171713` sits on `#f4d548` fills.

---

## 4. Performance & Perceived-Speed Patterns

1. **Below-the-fold rendering deferral (`content-visibility`):**
   ```css
   .catalog-section,
   .smart-bundles-section,
   .home-process-faq,
   .guides-section,
   .site-footer {
     content-visibility: auto;
     contain-intrinsic-size: auto 720px;
   }
   ```
   Cuts initial layout/paint cost on mobile dramatically without altering visual layout.
2. **Instant `t=0` Hero without WebGL bundle:** Zero Three.js download on `/`; pure CSS orbital animation starts painting before JS finishes downloading.
3. **`DeferredImg` pattern (preventing `loading="lazy"` storm):**
   Chromium expands native `loading="lazy"` margins to 1250–2500px on slow 3G, stalling `window.load`. `DeferredImg` renders a 1×1 transparent GIF until `window.load` fires, then activates images inside an `IntersectionObserver` (`rootMargin: '220px'`) — or immediately post-load for above-the-fold chips (`eagerAfterLoad`).
4. **Instant mobile tap response:**
   ```css
   .need-goal-btn, .need-budget-pill, .catalog-scope button,
   .catalog-filters button, .site-button, .hero-quick-chip {
     touch-action: manipulation;
     -webkit-user-select: none;
     user-select: none;
   }
   ```
   Removes the 300ms double-tap zoom delay on mobile Safari/Chrome.
5. **Pre-hydration click replay (`_document.tsx`):**
   Early event listener captures clicks on `[data-need-id]` or `[data-budget-id]` before React hydrates and stores them on `window.__FLUXO_PENDING_NEED__` / `window.__FLUXO_PENDING_BUDGET__`. `NeedFinder` reads and applies them on mount so first-second taps are never dropped.
6. **Concurrent catalog filtering:** `Catalog.tsx` wraps `scope`, `category`, `query`, and `sortBy` in React `useDeferredValue()` so typing in search stays buttery smooth even across large catalogs.
7. **Non-blocking third-party trust seals:** `TrustSeal` in `Footer.tsx` waits for `window.load` + viewport intersection (`rootMargin: '40px'`), and enforces a `7000ms` timeout that replaces any hung third-party image with a clean local fallback link so the browser tab spinner never spins forever.
8. **Zero layout shift on dynamic prices:** `.live-amount` reserves `min-inline-size: 7ch` with `font-variant-numeric: tabular-nums`.
9. **Static-export link hygiene:** Internal `<Link>` elements use `prefetch={false}` to avoid prefetch storms on slow networks.
