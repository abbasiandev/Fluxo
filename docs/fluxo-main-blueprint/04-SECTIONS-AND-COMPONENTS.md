# 04 — Main-Page Sections, Cards, Modals & Interactive States

This document covers every section below the Hero (`#need-finder` → `#articles`) plus the overlays (`PurchaseModal`, `CompareModal`, `LivePriceGate`) rendered on `fluxo.ir/`.

---

## 1. `NeedFinder` (`#need-finder`)

Source: `frontend/components/NeedFinder.tsx`

- **Container:** `.need-finder-section.site-container` — `padding-block: clamp(56px, 8vw, 108px); border-bottom: 1px solid var(--site-line);`
- **Header (`.need-finder-header`):** Centered, `max-width: 720px; margin: 0 auto 36px;`.
  - Eyebrow: `۰۱ · انتخاب سریع در ۳۰ ثانیه`
  - H2: `font: 400 clamp(34px, 5vw, 60px)/1.35 var(--site-display);` with mid-sentence `.accent-text` highlight.
  - Lead: `font-size: 16px; line-height: 1.9; color: var(--site-muted); margin-top: 16px;`.
- **Goal Selector Grid (`.need-finder-goals`, `role="group"`):**
  - `display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 28px;` (`3 col` `<=1000px`, `2 col` `<=640px`).
  - Each button (`.need-goal-btn`): `display: flex; flex-direction: column; align-items: flex-start; text-align: right; gap: 6px; padding: 16px; border-radius: 16px; border: 1px solid var(--site-line); background: var(--site-surface); color: var(--site-ink);`
  - Title `strong`: `14px; font-weight: 700;`. Subtitle `span`: `12px; line-height: 1.7; color: var(--site-muted);`.
  - Hover: `border-color: var(--site-accent-text); transform: translateY(-2px);`.
  - Active (`.is-active`, `aria-pressed="true"`): `background: var(--site-accent); border-color: var(--site-accent); color: #171713;` with subtitle `color: rgba(23, 23, 19, 0.78);`.
  - Pre-hydration support: `data-need-id` attributes allow early taps before React finishes hydrating to be replayed immediately after mount.
- **Budget Filter Bar (`.need-budget-bar`, `role="group"`):**
  - Flex wrap centered, `gap: 8px; margin-bottom: 24px;`. Label `فیلتر بودجه:` (`12px`, muted).
  - 4 pills (`.need-budget-pill`, `data-budget-id`): `min-height: 38px; padding: 7px 14px; border-radius: 99px; border: 1px solid var(--site-line); background: var(--site-surface); color: var(--site-muted); font-size: 12px;`.
  - Active (`.is-active`, `aria-pressed="true"`): solid gold `#f4d548`, dark ink `#171713`, `font-weight: 700`.
- **Recommendation Cards Grid (`.need-finder-grid`, `aria-live="polite"`):**
  - `repeat(3, minmax(0, 1fr)); gap: 18px;` (`2 col` `<=1000px`, `1 col` `<=640px`).
  - Card (`.need-pick-card`): `position: relative; display: flex; flex-direction: column; padding: 22px; border-radius: var(--site-radius); border: 1px solid var(--site-line); background: var(--site-surface);`. Hover: `border-color: var(--site-accent-text); transform: translateY(-3px);`.
  - **Top pick highlight (index `0`, `.is-top-pick`):** `border-color: var(--site-accent-text);` + floating pill badge (`.need-top-pick-badge`): `position: absolute; top: -11px; right: 18px; font-size: 10px; font-weight: 700; padding: 3px 10px; border-radius: 99px; background: var(--site-accent); color: #171713;` (`پیشنهاد اول فلوکسو`).
  - **Card top (`.need-pick-top`):** `62×62` white `.catalog-logo` box (44×44 `<img>`) + role badge pill (`.need-role-badge`, `11px; font-weight: 600; color: var(--site-accent-text); background: var(--site-raised); border: 1px solid var(--site-line); padding: 6px 10px; border-radius: 99px;`).
  - **Card body:** English label (`.catalog-english`, `dir="ltr"`, `12px`, accent), Persian `<h3>` (`17px; line-height: 1.7;`), activation+delivery chip (`.need-card-activation`, `11px`, raised pill), 2-bullet feature list (`13px; line-height: 1.9; color: var(--site-muted);`).
  - **Card footer (`.need-pick-footer`):** `margin-top: auto; border-top: 1px solid var(--site-line); padding-top: 16px; display: flex; flex-direction: column; gap: 14px;` with duration (`11px`), bold price (`21px`, unit `12px`), and full-width `.site-button.need-pick-cta` (`min-height: 46px;`).
- **Empty budget state:** `.catalog-empty` message + `.site-button` to reset budget to `'all'`.
- **Actions row (`.need-finder-actions`):** Centered flex wrap (`gap: 18px; margin-top: 28px;`). Contains outlined accent pill `.need-compare-btn` (visible when `>=2` picks, opens Quick Compare Table Modal) and `.text-link` scrolling to `#products`.

---

## 2. `Catalog` & `Product3DCard` (`#products`)

Source: `frontend/components/Products/Catalog.tsx`, `frontend/components/Products/Product3DCard.tsx`

- **Outer section:** `.catalog-section` (`padding-block: var(--site-section-space); content-visibility: auto; contain-intrinsic-size: auto 720px;`).
- **Compact Header (`.catalog-heading-compact`):** Centered `max-width: 680px; margin: 0 auto 36px;`. Eyebrow `۰۲ · کاتالوگ و مقایسه`, H2 `clamp(32px, 4.8vw, 56px)`, lead `15px`.
- **Toolbar (`.catalog-toolbar`):** Flex `space-between`, `gap: 24px; margin-bottom: 24px;` (stacks vertically at `<=540px`).
  - Search input (`.catalog-search`, `width: min(100%, 440px)`): `height: 54px; border-radius: 99px; border: 1px solid var(--site-line); background: var(--site-surface); color: var(--site-ink); padding: 12px 48px 12px 16px; font-size: 14px;`. Search SVG positioned `right: 18px; top: 17px; width: 20px; height: 20px;` (muted, `pointer-events: none`).
  - Meta group (`.catalog-toolbar-meta`, `gap: 14px`): `<select>` pill (`.catalog-sort select`, `min-height: 46px; padding: 8px 16px; border-radius: 99px; border: 1px solid var(--site-line); background: var(--site-surface); color: var(--site-ink); font-size: 13px;`) with options: `پیشنهادی`, `ارزان‌ترین`, `گران‌ترین`; plus live result count `<span role="status" class="catalog-count">` (`13px`, muted).
- **Scope Pills (`.catalog-scope`, `gap: 8px; margin-bottom: 16px`):** Primary scope toggle (`اکانت‌های هوش مصنوعی` vs `سایر سرویس‌های دیجیتال`). Idle uses `var(--site-raised)`, active (`aria-pressed="true"`) uses solid gold `#f4d548` + `#171713`. Changing scope resets category to `'all'`.
- **Category Pills (`.catalog-filters`, `gap: 8px; margin-bottom: 32px`):** Idle is `transparent` with `1px solid var(--site-line)`, active (`aria-pressed="true"`) is solid gold `#f4d548` + `#171713`. Min-height `44px` on both rows.
- **Product Grid (`.catalog-grid`):** `repeat(3, minmax(0, 1fr)); gap: 20px;` (`2 col` `<=1000px`, `1 col` `<=540px`).
  - Initial cap on `/`: `initialLimit={12}` (when `category === 'all'` and search query is empty). Expand button persists across back/forward navigation using a `Set` keyed by `window.history.state?.key`.

### `Product3DCard` Anatomy (NO Nested Interactive Elements!)
```html
<article class="catalog-card [is-compared]">
  <a class="catalog-card-link" href="/products/[slug]">
    <div class="catalog-card-top">
      <div class="catalog-logo"><img width="48" height="48" alt="" /></div>
      <span class="catalog-category">هوش مصنوعی</span>
      <span class="catalog-popular">پرفروش</span>       <!-- optional -->
      <span class="catalog-discount">تخفیف</span>       <!-- optional -->
    </div>
    <div class="catalog-card-body">
      <span class="catalog-english" dir="ltr">ChatGPT Plus</span>
      <h3>اشتراک ChatGPT Plus</h3>
      <p>Short factual description...</p>
      <div class="catalog-card-meta">
        <span>روی ایمیل شخصی</span>
        <span>تحویل دیجیتال پس از هماهنگی</span>
      </div>
    </div>
    <div class="catalog-card-price">
      <small>دسترسی ۱ ماه (قابل تمدید)</small>
      <strong><span class="live-amount">۳٬۹۹۹٬۰۰۰</span> <span>تومان</span></strong>
    </div>
    <div class="catalog-card-bottom">
      <span>مشاهده مشخصات</span>
      <span class="catalog-action">بررسی و انتخاب <span aria-hidden="true">↖</span></span>
    </div>
  </a>
  <!-- Sibling control OUTSIDE <a> to prevent invalid nested interactive HTML -->
  <div class="catalog-card-controls">
    <button type="button" class="compare-toggle-btn [+is-active]" aria-pressed="false">
      + افزودن به مقایسه
    </button>
  </div>
</article>
```
- Card container: `background: var(--site-surface); border: 1px solid var(--site-line); border-radius: var(--site-radius); overflow: hidden; display: flex; flex-direction: column; min-width: 0;`. Hover: `border-color: var(--site-accent-text); transform: translateY(-3px);`. Focus inside: `outline: 3px solid var(--site-accent-text); outline-offset: 4px;` (link itself suppresses outline so card highlights uniformly). `.is-compared` keeps `border-color: var(--site-accent-text);`.
- Logo box (`.catalog-logo`): `62×62; padding: 8px; border-radius: 15px; background: #fff; display: grid; place-items: center; flex-shrink: 0;`.
- Badges: `.catalog-popular` (`margin-inline-start: auto; font-size: 10px; font-weight: 700; background: var(--site-accent); color: #171713; padding: 4px 9px; border-radius: 99px;`). `.catalog-discount` (`font-size: 11px; color: var(--site-accent-text); border: 1px solid var(--site-line); padding: 4px 8px; border-radius: 99px;`; removes `margin-inline-start: auto` if `.catalog-popular` precedes it).
- Compare toggle (`.compare-toggle-btn`): `min-height: 40px; border-radius: 10px; border: 1px dashed var(--site-line); background: transparent; color: var(--site-muted); font-size: 12px; font-weight: 600;`. Active (`.is-active`): solid border `var(--site-accent-text)`, bg `var(--site-raised)`, text `var(--site-accent-text)`, label `در لیست مقایسه ✓`. Disabled at max `3` items: `opacity: 0.45; cursor: not-allowed;`.

### Empty State & Unlisted Tool Request Banner (`#request-tool`)
- **Empty State:** Centered `.catalog-empty` (`padding: 40px`) with `.site-button` reset action + anchor link to `#request-tool`.
- **Request Banner (`.catalog-request-banner`):** `margin-top: 40px; padding: 28px; border-radius: var(--site-radius); border: 1px solid var(--site-line); background: var(--site-surface); display: grid; grid-template-columns: 1fr 1.2fr; gap: 28px; align-items: center;` (stacks `1fr` at `<=1000px`).
  - Left copy: eyebrow (`سفارش ابزار ناموجود`), H3 (`20px`), muted description (`14px`).
  - Right form (`.catalog-request-form`): `grid-template-columns: 1fr 1fr auto; gap: 10px;` (`1fr 1fr` `<=1000px`, `1fr` `<=768px`). Inputs: `min-height: 48px; padding: 10px 14px; border-radius: 12px; border: 1px solid var(--site-line); background: var(--site-bg); color: var(--site-ink); font-size: 13px;`. Submit `.site-button` (`min-height: 48px`). Full-span validation error (`#fca5a5`, `12px`) and Telegram fallback link (`var(--site-accent-text)`, `12px`).
  - Success state (`.catalog-request-success`): `padding: 18px; border-radius: 16px; border: 1px solid var(--site-accent-text); background: var(--site-raised);` displaying tracking code (`dir="ltr"`, accent color) + reset button.

### Floating Compare Tray & Compare Table Modal
- **Tray (`.compare-tray`):** Appears when `compareIds.length >= 1`. `position: fixed; inset: auto 16px 16px; z-index: 950; max-width: 960px; margin-inline: auto; padding: 14px 18px; border-radius: 18px; border: 1px solid var(--site-accent-text); background: var(--site-surface); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);`
  - Chips (`.compare-chip`): pill with `var(--site-raised)`, `1px solid var(--site-line)`, LTR product name + `×` remove button.
  - Actions: `.compare-clear-btn` (`min-height: 44px`, outlined pill) + `.compare-open-btn` (`.site-button`, disabled until `>=2` selected).
- **Modal (`.compare-modal-overlay`, `z-index: 10000`):** Backdrop `rgba(0,0,0,0.74)` + `blur(6px)`. Modal `width: min(100%, 960px); max-height: 90vh; border-radius: 22px; border: 1px solid var(--site-line); background: var(--site-surface);`. Header with `38×38` circular close button (`×`). Scrollable table (`min-width: 580px`) comparing: Price (accent bold `16px`), Duration, Activation Type, Warranty, Top 3 Features (`<ul>`), and Select CTA link. Closes on `Escape` or backdrop click.

---

## 3. `SmartBundles` (`#bundles`) & `PurchaseModal`

Source: `frontend/components/Products/SmartBundles.tsx`, `frontend/components/Purchase/PurchaseModal.tsx`

### Smart Bundles Grid
- **Section:** `.smart-bundles-section.site-container` (`padding-block: clamp(48px, 7vw, 88px); content-visibility: auto;`).
- **Grid (`.bundle-grid`):** `repeat(3, minmax(0, 1fr)); gap: 20px;` (`2 col` `<=1000px`, `1 col` `<=640px`).
- **Card (`.bundle-card`):** `display: flex; flex-direction: column; padding: 24px; border-radius: var(--site-radius); border: 1px solid var(--site-line); background: var(--site-surface);`. Hover: `border-color: var(--site-accent-text); transform: translateY(-2px);`.
  - Top row: paired `38×38` white-backed logos (`border-radius: 10px; padding: 4px`) separated by gold `+` (`18px; font-weight: 800; color: var(--site-accent-text);`), plus `.bundle-savings-pill` (solid gold pill, `11px; font-weight: 700; color: #171713;`).
  - Highlight kicker (`11px`, accent, `font-weight: 600`), H3 (`19px`), subtitle (`13px; line-height: 1.9; muted`).
  - Included items box (`.bundle-items-list`): `padding: 12px 14px; border-radius: 14px; border: 1px solid var(--site-line); background: var(--site-raised); display: grid; gap: 8px; font-size: 12px;` — each row links item name (`dir="ltr"`) on start and shows live price on end.
  - Price box (`.bundle-price-box`, `margin-top: auto`): strikethrough `<del>` (`12px`, muted) + bold total (`22px`, unit `12px`) on start, emerald savings label (`11px; font-weight: 600; color: #6ee7b7` dark / `#047857` light) on end.
  - CTA: full-width `.site-button.bundle-cta` (`min-height: 46px`). Clicking calls `ensureLivePrices()` if not yet live, then opens `PurchaseModal`.

### `PurchaseModal` (Order Preview / Checkout Sheet)
- **Overlay:** `position: fixed; inset: 0; z-index: 9999; background: rgba(0,0,0,0.72); backdrop-filter: blur(6px); padding: 16px;`.
- **Container (`.modal-container.order-modal`):** `max-width: 500px; width: 100%; max-height: 92vh; overflow-y: auto; border-radius: 22px; border: 1px solid var(--site-line); background: var(--site-surface); box-shadow: 0 32px 80px rgba(0,0,0,0.45); direction: rtl;`.
- **Anatomy:**
  1. Circular `38×38` close button at top-left (`top: 16px; left: 16px`).
  2. Header: white-backed `44×44` logo wrap (`border-radius: 12px; padding: 6px`) + product title (`16px; font-weight: 700`) + accent price/duration line (`13px`).
  3. 2-column tab bar (`.order-tabs`): `ثبت سریع سفارش` | `ورود با شماره موبایل`. Active tab has `2px` bottom border in `var(--site-accent-text)` and `var(--site-raised)` fill.
  4. Summary panel (`.payment-summary`): `background: var(--site-raised); border: 1px solid var(--site-line); border-radius: 16px; padding: 14px 16px;`. Rows (`13px`) for activation, base price, delivery fee (`۰ تومان`), delivery method, warranty, optional plan/discount (`#6ee7b7`), and top-bordered `.total` row (`15px; font-weight: 700;`, accent final price with strikethrough original).
  5. Tracking code banner (`.order-code-banner`, shown after inquiry/order): gold border, `rgba(244,213,72,0.08)` tint, `dir="ltr"` code (`17px; letter-spacing: 1px`), pill copy button.
  6. Inputs (`min-height: 44px; border-radius: 12px; background: var(--site-bg); border: 1px solid var(--site-line);`): phone (`dir="ltr"`), required activation email (`dir="ltr"`, invalid border `rgba(239,68,68,0.85)` + helper message), coupon row with outlined accent `اعمال` button.
  7. Terms acceptance checkbox box (`.terms-checkbox-label`): `background: var(--site-raised); border: 1px solid var(--site-line); border-radius: 12px; padding: 10px 12px; font-size: 12px; accent-color: var(--site-accent);`.
  8. CTAs: Primary full-width pill `.pay-button` (`min-height: 50px; background: var(--site-accent); color: #171713;`) + secondary outlined pill `.order-secondary-btn` (`min-height: 44px`).
  9. Dismisses on `Escape` or overlay click.

---

## 4. 3-Step Process & Native FAQ Accordion (`#faq`)

Source: `frontend/pages/index.tsx`

- **Section:** `.home-process-faq.site-container` — `padding-block: clamp(48px, 7vw, 96px); border-top: 1px solid var(--site-line); content-visibility: auto;`
- **Header (`.process-header`):** Centered `max-width: 680px; margin: 0 auto 40px;`. Eyebrow `۰۳ · مسیر ساده خرید و پاسخ به سوالات`, H2 `clamp(32px, 4.8vw, 56px)`.
- **Steps Grid (`.simple-steps-grid`):** `repeat(3, minmax(0, 1fr)); gap: 18px; margin-bottom: 40px;` (`2 col` `<=1000px`, `1 col` `<=640px`).
  - Card (`.simple-step-card`): `padding: 24px; border-radius: var(--site-radius); border: 1px solid var(--site-line); background: var(--site-surface);`.
  - Step index `<span>`: `۰۱`, `۰۲`, `۰۳` (`color: var(--site-accent-text); font: 700 13px monospace; margin-bottom: 12px;`).
  - Heading `<h3>`: `17px; margin-bottom: 10px;`. Copy `<p>`: `13px; line-height: 1.95; color: var(--site-muted);`.
- **FAQ List (`.faq-list`):** `max-width: 820px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px;`.
  - Uses native semantic `<details class="faq-item">` + `<summary>` (**zero JS needed!**).
  - Item: `border-radius: 16px; border: 1px solid var(--site-line); background: var(--site-surface); overflow: hidden;`.
  - Summary: `padding: 18px 20px; font-size: 15px; font-weight: 600; color: var(--site-ink); cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 12px;`. Hide default arrow with `summary::-webkit-details-marker { display: none; }`.
  - Custom toggle glyph (`::after`): `+` (`color: var(--site-accent-text); font-size: 20px; line-height: 1;`); changes to `−` on `.faq-item[open] summary::after`.
  - Answer `<p>`: `padding: 0 20px 18px; color: var(--site-muted); font-size: 14px; line-height: 2;`.
- **Policy link:** Centered `.faq-policy-link` (`margin-top: 26px`) with `.text-link` pointing to `/policy`.

---

## 5. Editorial Selection Guides & `ArticleCard` (`#articles`)

Source: `frontend/pages/index.tsx`, `frontend/components/Articles/ArticleCard.tsx`

- **Section:** `.guides-section.site-container` — `padding-block: 40px var(--site-section-space); content-visibility: auto;`
- **Editorial Heading (`.editorial-heading`):** Centered, `margin-bottom: 64px;` (`48px` `<=800px`).
  - Eyebrow: `۰۴ · راهنمای انتخاب`
  - **Dramatic Display H2:** `font: 400 clamp(48px, 7.2vw, 100px)/1.3 var(--site-display);` — line 1 solid ink, line 2 `.accent-text`.
  - Subtitle: `font-size: 18px; line-height: 2; color: var(--site-muted); max-width: 600px; margin: 28px auto 0;`.
- **Grid (`.home-article-grid`):** `repeat(3, minmax(0, 1fr)); gap: 22px;` (`2 col` `<=1024px`, `1 col` `<=768px`).
- **`ArticleCard` Anatomy:**
  - Wrapped in `<Link class="article-card-link">`. Card: `background: var(--site-surface); border: 1px solid var(--site-line); border-radius: 20px; overflow: hidden; height: 100%; display: flex; flex-direction: column;`. Hover: `transform: translateY(-4px); border-color: var(--site-accent-text);`.
  - Cover (`.article-image-container`): `aspect-ratio: 16 / 9; background: var(--site-raised); opacity: .88; overflow: hidden;`. Image scales to `1.04` on card hover (`transition: transform 0.35s ease`).
  - Category pill (`.category-badge`): `position: absolute; top: 12px; right: 12px; padding: 6px 12px; border-radius: 99px; background: rgba(5, 5, 5, 0.78); backdrop-filter: blur(8px); color: #f5f5f7; font-size: 11px; font-weight: 600; z-index: 2;`.
  - Content (`.article-content`): `padding: 20px; gap: 12px; flex: 1; display: flex; flex-direction: column;` (`padding: 16px` `<=768px`).
    - Title (`h3`): `17px; font-weight: 700; line-height: 1.55; -webkit-line-clamp: 2;` (`16px` `<=768px`).
    - Excerpt (`p`): `13px; line-height: 1.9; color: var(--site-muted); -webkit-line-clamp: 3;`.
    - Meta footer (`.article-meta`): `margin-top: auto; padding-top: 12px; border-top: 1px solid var(--site-line); display: flex; justify-content: space-between; font-size: 12px; color: var(--site-muted);`. Clock SVG (`16×16`) in `var(--site-accent-text)` + Persian date (`Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' })`).
- **Footer CTA:** Centered `.guides-more-link` (`margin-top: 34px`) with `.site-button` → `/blog`.

---

## 6. `LivePrices` (`<Amount>`) & `LivePriceGate` Toast

Source: `frontend/components/LivePrices.tsx`, `frontend/components/Layout/LivePriceGate.tsx`

- **Price stability (`.live-amount`):** `display: inline-block; min-inline-size: 7ch; font-variant-numeric: tabular-nums; transition: opacity 0.2s ease;` — prevents layout jitter when live numbers replace static snapshots.
- **Sync pulse (`.is-syncing`):** `opacity: 0.65; animation: live-amount-pulse 1.2s ease-in-out infinite;` (`0.52` ↔ `0.88`).
- **Non-blocking floating pill (`.live-price-toast-wrap`):** `position: fixed; inset-inline: 16px; inset-block-end: 18px; z-index: 60; pointer-events: none; display: flex; justify-content: center;`.
  - Inner pill (`.live-price-pill`, `pointer-events: auto`): `max-width: min(420px, calc(100vw - 24px)); padding: 10px 14px; border-radius: 999px; backdrop-filter: blur(20px) saturate(180%); font-size: 13px; font-weight: 600; gap: 10px;`.
  - **Loading state:** `16×16` circular dual-arc spinner (`lpg-spin 0.8s linear infinite`) + `در حال به‌روزرسانی قیمت روز…`.
  - **Fallback state:** `8px` glowing amber dot (`#fbbf24`) + `قیمت‌های پایه نمایش داده شد` + pill retry button (`به‌روزرسانی`) + dismiss button (`×`).
  - **Exact glass colors:** Listed in `01-DESIGN-TOKENS.md` Section 3.
  - **UX rule:** Never block the page behind a full-screen loading curtain for pricing; always render snapshot prices immediately and update non-blockingly.
