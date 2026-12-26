# 03 — Header, Quick Search, Hero, Footer & Floating Support

This document specifies the exact structure, visual CSS rules, inline SVG icons, and interaction logic for every chrome and above-the-fold element on `fluxo.ir/`.

---

## 1. `RouteProgressBar`

Source: `frontend/components/Layout/RouteProgressBar.tsx`

- **Position & size:** Fixed across top edge (`top: 0; right: 0; left: 0; height: 2.5px; z-index: 2000; pointer-events: none;`).
- **Color & transform:** `background: var(--site-accent); transform-origin: right center; transform: scaleX(0); opacity: 0;`.
- **RTL animation:** Animates right-to-left (`transform-origin: right center`).
- **Active class (`.is-active`):** `opacity: 1; transform: scaleX(0.82); transition: transform 1.6s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.1s ease;`
- **Idle transition:** `transition: transform 0.35s ease, opacity 0.2s ease;`
- **Behavior:** Triggers on route path change (ignoring hash/query-only jumps), auto-resets after `12000ms` safety cap or `80ms` after completion/error.

---

## 2. `NavigationBar` (`<header class="site-header">`)

Source: `frontend/components/Layout/NavigationBar.tsx`

### Visual Spec
- **Bar:** `position: fixed; inset: 0 0 auto; z-index: 1000; background: var(--site-header); border-bottom: 1px solid var(--site-line); backdrop-filter: blur(14px);`
- **Mobile / coarse pointer (`<=1023px`, `<=768px`, `pointer: coarse`):** Removes `backdrop-filter` and switches to solid `background: var(--site-bg)`.
- **Inner row (`.site-nav`):** `height: 76px` (`68px` at `<=540px`), `padding-inline: clamp(20px, 3vw, 48px)` (`16px` at `<=540px`), `display: flex; align-items: center; justify-content: space-between; gap: 24px;`

### Left/Start: Wordmark (`.site-wordmark`)
```html
<a href="/" class="site-wordmark" aria-label="فلوکسو، صفحه اصلی">
  <span class="wordmark-symbol" aria-hidden="true">F<span>.</span></span>
  <span>فلوکسو</span>
</a>
```
- `.wordmark-symbol`: `font: 800 34px/1 system-ui, sans-serif; letter-spacing: -4px; direction: ltr;` (`30px` at `<=540px`).
- Inner dot `<span>`: `color: var(--site-accent-text);`.
- Label: `font-weight: 700; font-size: 18px;` (`15px` at `<=540px`).

### Center: Primary Nav Links (`.site-nav-links`)
- Hidden at `<=1000px`. Flex row, `gap: 28px; align-items: center;`.
- Links: `خانه` (`/` or `#home`), `کاتالوگ اکانت‌ها` (`/products` or `#products`), `راهنمای انتخاب` (`/blog`), `پشتیبانی` (`/contact`).
- Link style: `font-size: 14px; color: var(--site-ink); min-height: 44px; display: grid; place-items: center; position: relative;`.
- Hover/Active underline (`::after`): `height: 1px; position: absolute; inset: auto 0 6px; background: var(--site-accent-text); transform: scaleX(0); transition: transform .2s;`. Scales to `scaleX(1)` on hover or `.is-active`. Active link color becomes `var(--site-accent-text)` with `aria-current="location"`.
- **Homepage scroll-spy:** Marker at `window.scrollY + Math.min(window.innerHeight * 0.35, 280)`. Highlights `#home` or `#products` as user scrolls past each section's `offsetTop`.

### End/Actions (`.site-nav-actions`, `gap: 12px`, `4px` at `<=540px`)
1. **Quick Search Icon Button** (`.site-icon-button`): opens Quick Search modal (`Ctrl+K` / `Cmd+K`).
2. **Mobile Account Icon Link** (`.site-icon-button.nav-account-icon`): hidden on desktop; `display: grid` at `<=540px`. Links to `/account` or `/account#track`.
3. **Desktop Account Pill Link** (`.nav-account`): hidden at `<=540px`. `padding: 9px 20px; min-height: 44px; border: 1px solid var(--site-accent-text); border-radius: 99px; color: var(--site-accent-text); font-size: 13px; font-weight: 600;`. Hover flips to solid `background: var(--site-accent); color: #171713; border-color: var(--site-accent);`. Label: `ورود / پیگیری` (guest) or `حساب کاربری` (signed in).
4. **Theme Toggle Button** (`.site-icon-button`): switches `data-theme` between `'dark'` and `'light'` and persists `localStorage['fluxo-theme']`.
5. **Mobile Menu Toggle** (`.site-icon-button.menu-toggle`): `display: none` desktop, `display: grid` at `<=1000px`. Attributes: `aria-controls="site-mobile-menu"`, `aria-expanded={open}`.

- All `.site-icon-button`: `width: 44px; height: 44px; border: none; border-radius: 50%; background: transparent; color: var(--site-ink); display: grid; place-items: center;`. Hover: `background: var(--site-raised);`. Icons: `22px × 22px`.

### Exact Header Inline SVGs (`viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`)
- **Search (`strokeWidth="1.6"`):** `<circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />`
- **Account (`strokeWidth="1.6"`):** `<circle cx="12" cy="8" r="4" /><path d="M5 20c1.5-3.5 4.2-5 7-5s5.5 1.5 7 5" />`
- **Theme Sun (`strokeWidth="1.5"`):** `<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />`
- **Menu Open / Close (`strokeWidth="1.5"`):** Open: `<path d="M4 8h16M4 16h16" />` | Close: `<path d="M6 6l12 12M6 18L18 6" />`

### Mobile Drawer (`.site-mobile-menu`)
- `position: absolute; inset: 76px 0 auto;` (`top: 68px` at `<=540px`), `background: var(--site-bg); padding: 20px var(--site-gutter); border-bottom: 1px solid var(--site-line);`.
- Uses HTML `hidden={!open}` so closed links are unreachable via Tab.
- Links: `display: block; padding: 14px 4px; color: var(--site-ink);`. Active: `color: var(--site-accent-text); border-inline-start: 2px solid var(--site-accent-text); padding-inline-start: 12px;`.
- Extra mobile links below main 4: `پیگیری سفارش با کد` (`/account#track`) and `ورود / عضویت با شماره موبایل` (`/login-phone`) or `حساب کاربری`.
- Closes on `Escape` (restoring focus to menu toggle) and on `routeChangeStart`.

---

## 3. `QuickSearchModal` (`Ctrl+K` / `Cmd+K`)

Rendered inside `NavigationBar` when `searchOpen === true`:
- **Backdrop (`.quick-search-overlay`):** `position: fixed; inset: 0; z-index: 10050; display: flex; align-items: flex-start; justify-content: center; padding: min(12vh, 96px) 16px 16px; background: rgba(0, 0, 0, 0.72); backdrop-filter: blur(8px);`
- **Dialog (`.quick-search-modal`):** `width: min(100%, 620px); border-radius: 22px; border: 1px solid var(--site-line); background: var(--site-surface); color: var(--site-ink); box-shadow: 0 32px 80px rgba(0, 0, 0, 0.5); overflow: hidden;` (`role="dialog" aria-modal="true" dir="rtl"`).
- **Header (`.quick-search-head`):** Flex row, `gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--site-line);`. Auto-focused `type="search"` input (`font-size: 15px; background: transparent; border: none;`) + circular `36×36` close button (`×`).
- **Results area (`.quick-search-results`):** `padding: 14px 18px; max-height: 55vh; overflow-y: auto;`.
  - Section label: `محبوب‌ترین اکانت‌ها` (empty query) or `نتایج جست‌وجو` (non-empty query) (`11px`, muted).
  - Up to **6** items (`display: grid; gap: 8px;`). Each `<a>` row: `padding: 10px 12px; border-radius: 14px; border: 1px solid var(--site-line); background: var(--site-raised); display: flex; justify-content: space-between; align-items: center; gap: 12px;`. Hover border shifts to `var(--site-accent-text)`.
  - Item start: `36×36` white-backed logo (`border-radius: 9px; padding: 3px`) + truncated Persian `<strong>` (`13px; max-width: 280px`, `160px` at `<=540px`) + English `<span>` (`11px`, muted, `dir="ltr"`).
  - Item end: live formatted price (`12px; font-weight: 700; color: var(--site-accent-text); white-space: nowrap;`).
  - Loading state: `در حال آماده‌سازی فهرست اکانت‌ها...`
  - Empty state: message + link to request unlisted item (`/contact?intent=request`).
- **Footer bar (`.quick-search-foot`):** `padding: 12px 18px; border-top: 1px solid var(--site-line); background: var(--site-bg); font-size: 12px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px;`. Accent links to full catalog and unlisted tool request.

---

## 4. `WebGLHero` (`#home`, `.flash-hero`) — Layer-by-Layer Spec

Source: `frontend/components/WebGLHero.tsx` + `globals.css` + `rive-redesign.css`

> **Why it's named `WebGLHero` but has zero WebGL:** For mobile performance and instant `t=0` first paint, `fluxo.ir` replaced the heavy 732KB Three.js bundle with pure GPU-composited CSS orbital rings!

### Outer Container (`.flash-hero`)
- `position: relative; overflow: hidden; isolation: isolate;`
- `background: var(--color-canvas)` (`#070314` dark / `#f4f7fb` light) — **Mode A live replica**.
- Effective height/padding (from `rive-redesign.css` final override):
  - Desktop: `min-height: clamp(560px, 74svh, 780px); padding: 116px var(--site-gutter) 56px;`
  - Mobile (`<=768px`): `min-height: auto; padding: 104px var(--site-gutter) 44px;`

### Layer 1 — Zero-JS GPU Orbital Backdrop (`.flash-fallback`, `aria-hidden="true"`, `z-index: 1`)
- `position: absolute; inset: 0; pointer-events: none; overflow: hidden; contain: layout style paint; display: grid; place-items: center; opacity: 1;`
- Base ambient glow (inherited from `globals.css`): `radial-gradient(circle at 64% 43%, rgba(139, 92, 246, .3), transparent 28%), radial-gradient(circle at 18% 72%, rgba(0, 245, 255, .12), transparent 30%), var(--color-canvas)`
- **3 child `<span>` elements:**
  1. `.hero-orbit-core`: `width & height: clamp(210px, 34vw, 390px); border-radius: 50%; background: radial-gradient(circle, rgba(244, 213, 72, 0.24) 0%, rgba(118, 87, 255, 0.14) 42%, transparent 70%); animation: fluxoCorePulse 5.5s ease-in-out infinite;`
  2. `.hero-orbit-ring.hero-orbit-ring-a`: `width: clamp(280px, 50vw, 620px); height: clamp(140px, 24vw, 290px); border-radius: 50%; border: 1px solid rgba(244, 213, 72, 0.34); box-shadow: 0 0 28px rgba(244, 213, 72, 0.08); transform: rotate(-16deg); animation: fluxoOrbitA 18s linear infinite;`
  3. `.hero-orbit-ring.hero-orbit-ring-b`: `width: clamp(320px, 58vw, 720px); height: clamp(170px, 29vw, 350px); border-radius: 50%; border: 1px solid rgba(86, 224, 194, 0.26); transform: rotate(22deg); animation: fluxoOrbitB 24s linear infinite;`
- **Offscreen / background pausing:** `IntersectionObserver` (`rootMargin: '80px'`) + `visibilitychange` toggles `.hero-offscreen` on `#home`, setting `animation-play-state: paused;` on all 3 elements.

### Layer 2 — Editorial Hero Content (`.flash-hero-content`, `z-index: 2`)
- Container: `position: relative; max-width: 1180px; margin: 0 auto; text-align: right;` (note: flex/inline children `.hero-cta-group`, `.hero-trust-strip`, and `.hero-quick-picks` explicitly center themselves!).
- **Kicker (`.flash-kicker`):** `FLUXO / انتخاب هوشمند اکانت AI` (`monospace, 11px, letter-spacing: .12em, color: var(--electric)`).
- **H1 (`#hero-title`):** `max-width: 760px; margin: 20px 0; font-family: var(--font-display); font-size: clamp(2.4rem, 6vw, 5.9rem); font-weight: 400; line-height: 1.16; text-wrap: balance; text-shadow: 0 10px 60px rgba(0,0,0,.28);`
  - Line 1: `انتخاب هوشمند اکانت AI،`
  - Line 2 (`<span>`): `ساده، شفاف و مطمئن.` — effective color `var(--site-accent-text)` (gold `#f4d548`). *(Note: `globals.css` adds `-webkit-text-stroke: 1px rgba(255,255,255,.8)` and cyan `text-shadow: 0 0 24px rgba(0,245,255,.24)` in live dark mode; omit stroke in light mode or Mode B.)*
- **Lead paragraph (`p`):** `max-width: 550px; font-size: clamp(1rem, 1.5vw, 1.2rem); line-height: 1.9; color: var(--color-text-muted);`
- **CTA Group (`.hero-cta-group`):** `display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 28px;`
  - Primary (`.flash-button.primary`): `min-height: 48px; padding: 14px 24px; border-radius: 4px; border: 0; background: linear-gradient(100deg, #00f5ff, #8b5cf6); color: #08031a; font-size: 15px; font-weight: 700; gap: 14px;` Hover: `translateY(-3px); box-shadow: 0 12px 36px rgba(0,245,255,.2);`. Label: `شروع انتخاب سریع (۳۰ ثانیه) ↙` → `#need-finder`.
  - Secondary (`.flash-button.secondary`): `min-height: 52px; padding: 14px 26px; border-radius: 99px; border: 1px solid var(--site-line); background: rgba(17, 17, 17, 0.55);` (light: `rgba(255,255,255,0.85)`), `color: var(--site-ink); font-size: 14px; font-weight: 600;`. Hover: border shifts to `var(--site-accent-text)`. Label: `مشاهده همه اکانت‌ها` → `#products`.
- **Trust Strip (`.hero-trust-strip`):** `display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px 18px; margin-top: 24px;`
  - 4 pills: `padding: 7px 12px; border-radius: 99px; border: 1px solid var(--site-line); background: rgba(17, 17, 17, 0.55);` (light: `rgba(255,255,255,0.85)`), `font-size: 12px; color: var(--site-muted); gap: 7px;`.
  - First item (official trust link `.hero-trust-link`): `border-color: var(--site-accent-text); color: var(--site-ink);`, hover bg `var(--site-raised)`.
  - Inline SVG icons (`15px × 15px`, `viewBox="0 0 24 24"`, `stroke="currentColor" strokeWidth="1.8"`, color `var(--site-accent-text)`):
    - Shield check: `<path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" /><path d="m9 12 2 2 4-4" />`
    - Clock: `<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />`
    - Check circle: `<path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="9" />`
    - Trend line: `<path d="M4 17l5-5 4 4 7-8" /><path d="M16 8h4v4" />`
- **Quick Picks Bar (`.hero-quick-picks`):** `margin-top: 28px; max-width: 960px; margin-inline: auto;`
  - Label: `دسترسی سریع به پرفروش‌ها:` (`12px`, muted, `margin-bottom: 12px`).
  - Flex-wrap centered list (`gap: 10px`) of **5** pill links (`.hero-quick-chip`): `padding: 8px 14px; border-radius: 99px; border: 1px solid var(--site-line); background: var(--site-surface); color: var(--site-ink); font-size: 12px; gap: 8px;`.
  - Each chip contains: `22×22` white-backed logo (`border-radius: 6px; padding: 2px`), bold `<strong dir="ltr">{nameEn}</strong>`, and accent price `<span>{price} تومان</span>`. Hover: `border-color: var(--site-accent-text); transform: translateY(-1px);`.

### Layer 3 — Telemetry Corners (`.flash-corner`, `z-index: 3`)
- `.flash-corner.top`: `position: absolute; left: 28px; top: 128px; font: 11px monospace; letter-spacing: .12em; color: #938ba9;` → `FLUXO / ۰۱`.
- `.flash-corner.bottom`: `top: auto; bottom: 28px; color: var(--electric);` → `جریان انتخاب را دنبال کنید ↓`.
- At `<=700px`: `left: 20px; top: 100px; font-size: 9px;`.

---

## 5. `Footer` (`#support`, `.site-footer`)

Source: `frontend/components/Layout/Footer.tsx`

- **Outer container:** `border-top: 1px solid var(--site-line); background: var(--site-bg); padding-top: 76px; color: var(--site-muted);` (`padding-top: 56px` at `<=540px`).
- **Main grid (`.footer-grid.footer-grid-4`):**
  - Desktop: `grid-template-columns: 1.5fr 1fr 1fr 1.1fr; gap: 40px; padding-bottom: 60px;`
  - Tablet (`<=1000px`): `repeat(2, minmax(0, 1fr))`
  - Mobile (`<=540px`): `1fr`, `gap: 40px`
- **Columns:**
  1. **Brand & Contact (`.footer-about`):** Wordmark (`margin-bottom: 24px`), concise mission paragraph (`13px; line-height: 2.1; max-width: 390px`), contact meta list (phone LTR, email LTR, support hours bold ink), Telegram external link (`min-height: 44px`).
  2. **Popular Items:** Heading `h2.footer-heading` (`14px; font-weight: 600; color: var(--site-ink); margin-bottom: 18px`) + 6 links (`min-height: 44px` tap target, hover turns `var(--site-accent-text)`).
  3. **Guides & Policies:** 6 internal links (Catalog, Track Order, About, Contact, Terms, Privacy).
  4. **Trust Seal (`.footer-support-column`):** Centered official Enamad seal slot (`.footer-enamad`, `min-height: 125px`). **Resilience pattern:** Only mounts after `window.load` AND `IntersectionObserver` (`rootMargin: '40px'`). If the third-party seal image fails or hangs beyond **7000ms**, clears `src` and renders a clean `.footer-enamad-fallback` bordered card (`min-height: 96px; border-radius: 12px; background: var(--site-raised); border: 1px solid var(--site-line);`). Below it sits `.footer-trust-caption` (`11px`) with verification ID (`dir="ltr"`).
- **Bottom Legal Bar (`.footer-bottom-line`):** `display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; border-top: 1px solid var(--site-line); padding-block: 24px; font-size: 11px;` (stacks vertically at `<=540px`). Left: copyright + domain (`dir="ltr"`). Right: pricing transparency note.

---

## 6. `FloatingSupport`

Source: `frontend/components/Layout/FloatingSupport.tsx`

- **Anchor:** `position: fixed; left: 18px; bottom: 18px; z-index: 930; display: flex; flex-direction: column; align-items: flex-start; gap: 10px;`
- **Toggle pill (`.floating-support-toggle`):** `display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 10px 16px; border-radius: 99px; border: 1px solid var(--site-accent-text); background: var(--site-surface); color: var(--site-ink); font-size: 12px; font-weight: 700; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);`.
  - Mobile (`<=768px`): Label hidden; converts to circular `48px × 48px` icon button (`padding: 0; justify-content: center;`).
  - Inline SVGs (`18×18`, `viewBox="0 0 24 24"`, color `var(--site-accent-text)`):
    - Chat bubble (`strokeWidth="1.8"`): `<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />`
    - Close (`strokeWidth="2"`): `<path d="M6 6l12 12M6 18L18 6" />`
- **Popover card (`.floating-support-popover`):** `width: min(290px, calc(100vw - 36px)); padding: 16px; border-radius: 18px; border: 1px solid var(--site-line); background: var(--site-surface); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45); display: grid; gap: 10px;`.
  - Header: bold title (`14px`) + support hours subtitle (`11px`, muted).
  - 3 action links (`min-height: 42px; padding: 8px 14px; border-radius: 12px; font-size: 13px; font-weight: 600; display: flex; justify-content: space-between;`):
    1. `.is-primary`: `background: var(--site-accent); border-color: var(--site-accent); color: #171713;` (external Telegram chat `↗`).
    2. Standard: `background: var(--site-raised); border: 1px solid var(--site-line); color: var(--site-ink);` (Track order `←`).
    3. Standard: Consultation/contact form (`←`).
- Dismisses on `Escape` and route changes.
