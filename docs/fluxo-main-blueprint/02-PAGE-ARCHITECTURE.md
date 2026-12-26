# 02 — Page Architecture, Wireframe & Breakpoint Matrix

This document defines the exact DOM shell, vertical section rhythm, container geometry, and responsive grid transitions of the `fluxo.ir` main page (`/`).

---

## 1. Document & App Shell Hierarchy

```text
<html lang="fa" dir="rtl" data-theme="dark | light" suppressHydrationWarning>
  <head>
    preload Vazirmatn .woff2?v=2
    anti-FOUC theme bootstrap (localStorage 'fluxo-theme')
    pre-hydration click buffer (__FLUXO_PENDING_NEED__ / __FLUXO_PENDING_BUDGET__)
    early live-price fetch (optional for dynamic pricing sites)
    Organization + WebSite + FAQPage JSON-LD
  </head>
  <body>
    <RouteProgressBar />                         <!-- fixed top 2.5px bar, z:2000 -->
    <a class="skip-link" href="#main-content">   <!-- offscreen until :focus, z:2000 -->
    <AuthProvider>
      <div class="route-content-layer">          <!-- isolation: isolate, z:0 -->
        <LivePrices>                             <!-- React context + bottom-center LivePriceGate toast -->
          <div class="rive-home">                <!-- bg: var(--site-bg), color: var(--site-ink) -->
            <NavigationBar />                    <!-- fixed 76px/68px header, z:1000 + QuickSearchModal z:10050 -->
            <main id="main-content" tabIndex={-1}>   <!-- overflow: clip -->
              <section id="home" class="flash-hero webgl-fallback">...</section>
              <section id="need-finder" class="need-finder-section site-container">...</section>
              <section id="products" class="catalog-section">
                <div class="site-container"><Catalog initialLimit={12} /></div>
              </section>
              <section id="bundles" class="smart-bundles-section site-container">...</section>
              <section id="faq" class="home-process-faq site-container">...</section>
              <section id="articles" class="guides-section site-container">...</section>
            </main>
            <Footer />                           <!-- id="support", .site-footer -->
          </div>
        </LivePrices>
      </div>
      <FloatingSupport />                        <!-- fixed left:18px bottom:18px, z:930 -->
    </AuthProvider>
  </body>
</html>
```

**Note on `overflow: clip`:** `.rive-home main { overflow: clip; }` prevents horizontal scroll from decorative rings or shadows without breaking `position: sticky` descendants.

**Anchor scroll offset:** `html { scroll-behavior: smooth; scroll-padding-top: 96px; }` ensures `#need-finder`, `#products`, `#bundles`, `#faq`, and `#articles` always land cleanly below the `76px` fixed header.

---

## 2. Full-Page Vertical Visual Wireframe (Desktop 1440px)

```text
+------------------------------------------------------------------------------+
| [Progress bar 2.5px gold top edge when navigating]                           |
| [F. فلوکسو]         خانه   کاتالوگ اکانت‌ها   راهنمای انتخاب   پشتیبانی     [🔍] [ورود/پیگیری] [☀] |  <- fixed 76px
+------------------------------------------------------------------------------+
| #home  (.flash-hero)  min-h: clamp(560px, 74svh, 780px)   bg: #070314        |
|                                                                              |
|  FLUXO / ۰۱                                   (rotating gold & mint ovals)   |  <- top-left corner
|                    FLUXO / انتخاب هوشمند اکانت AI                            |  <- .flash-kicker (cyan mono)
|              انتخاب هوشمند اکانت AI،                                         |  <- Lalezar H1 line 1
|               ساده، شفاف و مطمئن.                                            |  <- Lalezar H1 line 2 (accent)
|       نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید...                     |  <- lead paragraph
|       [ شروع انتخاب سریع (۳۰ ثانیه) ↙ ]   ( مشاهده همه اکانت‌ها )            |  <- gradient 4px + frosted pill
|      (🛡 اینماد) (⏱ فعال‌سازی) (✓ ضمانت) (↗ نرخ روز)                          |  <- 4 trust pills
|        دسترسی سریع به پرفروش‌ها:                                             |
|      (● ChatGPT) (● Grok) (● Gemini) (● Cursor) (● Spotify)                  |  <- 5 quick-pick chips
|  جریان انتخاب را دنبال کنید ↓                                                |  <- bottom-left corner
+------------------------------------------------------------------------------+
| #need-finder  (.need-finder-section .site-container)  border-bottom: 1px     |
|                      ۰۱ · انتخاب سریع در ۳۰ ثانیه                            |
|             برای چه کاری دنبال اکانت هوش مصنوعی هستید؟                       |
|                   [هدف۱*] [هدف۲] [هدف۳] [هدف۴] [هدف۵]                        |  <- 5-col grid (active solid gold)
|           فیلتر بودجه: (همه*) (اقتصادی) (حرفه‌ای) (پیشرفته)                  |  <- 4 pill toggles
|  +----------------------+  +----------------------+  +--------------------+  |
|  | [پیشنهاد اول فلوکسو] |  |                      |  |                    |  |  <- 3-col cards
|  | [Logo]     [نقش]     |  | [Logo]     [نقش]     |  | [Logo]    [نقش]    |  |     card 1 has gold
|  | EN / H3 / Badge      |  | EN / H3 / Badge      |  | EN / H3 / Badge    |  |     border + top pill
|  | • bullet 1 & 2       |  | • bullet 1 & 2       |  | • bullet 1 & 2     |  |
|  | --- Price / [CTA ←]  |  | --- Price / [CTA ←]  |  | --- Price / [CTA ←]|  |
|  +----------------------+  +----------------------+  +--------------------+  |
|              ( مقایسه این ۳ گزینه کنار هم ⇄ )   مقایسه همه ↓                 |
+------------------------------------------------------------------------------+
| #products  (.catalog-section > .site-container)   content-visibility: auto   |
|                        ۰۲ · کاتالوگ و مقایسه                                 |
|                      همه اکانت‌ها با قیمت شفاف                               |
|  ( 🔍 ابزار موردنظرتان را پیدا کنید… )       ( پیشنهادی ▾ )  ۲۷ اکانت        |  <- toolbar
|  ( اکانت‌های هوش مصنوعی* ) ( سایر سرویس‌های دیجیتال )                        |  <- scope pills
|  ( همه AI* ) ( پرفروش‌ها ) ( هوش مصنوعی ) ( طراحی ) ( برنامه‌نویسی ) ...     |  <- category pills
|  +-----------------+ +-----------------+ +-----------------+                 |
|  | Product3DCard   | | Product3DCard   | | Product3DCard   |   x 4 rows      |  <- 3-col grid (initialLimit=12)
|  | [Compare btn]   | | [Compare btn]   | | [Compare btn]   |                 |
|  +-----------------+ +-----------------+ +-----------------+                 |
|                  ( مشاهده همه ۲۷ ابزار (۱۵ مورد دیگر) )                      |  <- expand pill
|  +------------------------------------------------------------------------+  |
|  | #request-tool (.catalog-request-banner)  2-col (1fr 1.2fr)             |  |
|  | ابزار موردنظرتان در لیست نیست؟   | [نام ابزار] [موبایل/آیدی] [ارسال]   |  |
|  +------------------------------------------------------------------------+  |
+------------------------------------------------------------------------------+
| #bundles  (.smart-bundles-section .site-container)  content-visibility: auto |
|                     پک‌های ترکیبی · ۳٪ تخفیف ویژه                            |
|                  دو ابزار مکمل، با هزینه کمتر.                               |
|  +--------------------+  +--------------------+  +--------------------+      |
|  | [L1]+[L2] [۳٪]     |  | [L1]+[L2] [۳٪]     |  | [L1]+[L2] [۳٪]     |      |  <- 3-col grid
|  | Highlight / H3     |  | Highlight / H3     |  | Highlight / H3     |      |
|  | [raised item list] |  | [raised item list] |  | [raised item list] |      |
|  | del / Price / save |  | del / Price / save |  | del / Price / save |      |
|  | [ انتخاب این پک ↙ ]|  | [ انتخاب این پک ↙ ]|  | [ انتخاب این پک ↙ ]|      |
|  +--------------------+  +--------------------+  +--------------------+      |
+------------------------------------------------------------------------------+
| #faq  (.home-process-faq .site-container)  border-top: 1px                   |
|                ۰۳ · مسیر ساده خرید و پاسخ به سوالات                          |
|                 در ۳ قدم ساده، فعال و آماده استفاده.                         |
|  +--------------------+  +--------------------+  +--------------------+      |
|  | ۰۱ نیازتان...      |  | ۰۲ سفارش...        |  | ۰۳ فعال‌سازی...     |      |  <- 3-col steps
|  +--------------------+  +--------------------+  +--------------------+      |
|           +----------------------------------------------+                   |
|           | Q1 ...                                    +  |                   |  <- max-w: 820px
|           +----------------------------------------------+                   |     5 native <details>
|           | Q2 ...                                    +  |                   |
|           +----------------------------------------------+                   |
|              مشاهده شرایط ضمانت، بازگشت وجه و حریم خصوصی ←                   |
+------------------------------------------------------------------------------+
| #articles  (.guides-section .site-container)  content-visibility: auto       |
|                           ۰۴ · راهنمای انتخاب                                |
|                           کمتر جست‌وجو کنید.                                 |
|                            بهتر انتخاب کنید.                                 |  <- huge Lalezar H2 (up to 100px)
|  +--------------------+  +--------------------+  +--------------------+      |
|  | [16:9 img] [badge] |  | [16:9 img] [badge] |  | [16:9 img] [badge] |      |  <- 3-col .home-article-grid
|  | H3 / excerpt       |  | H3 / excerpt       |  | H3 / excerpt       |      |
|  | --- ⏱ min  date    |  | --- ⏱ min  date    |  | --- ⏱ min  date    |      |
|  +--------------------+  +--------------------+  +--------------------+      |
|                 ( مشاهده همه راهنماها و مقایسه‌ها ← )                        |
+------------------------------------------------------------------------------+
| #support  (.site-footer)  border-top: 1px  content-visibility: auto          |
|  [1.5fr About/Meta/TG]  [1fr Popular]  [1fr Policy/Links]  [1.1fr TrustSeal] |  <- 4-col grid
|  --------------------------------------------------------------------------  |
|  © 2026 فلوکسو (fluxo.ir)...            تمامی قیمت‌ها به تومان و بدون...     |
+------------------------------------------------------------------------------+
| Fixed overlays:                                                              |
|  • Bottom-left:  [💬 پشتیبانی و مشاوره]  (.floating-support, z:930)          |
|  • Bottom-center: [◌ در حال به‌روزرسانی قیمت روز…] (.live-price-pill, z:60)  |
|  • Bottom-center (when comparing): [.compare-tray, max-w:960px, z:950]       |
+------------------------------------------------------------------------------+
```

---

## 3. Indexed Eyebrow Rhythm

The page uses Persian numerals (`۰۱`–`۰۴`) as an editorial chapter cadence:

| Section ID | Eyebrow Text | Heading Strategy |
|---|---|---|
| `#home` | `FLUXO / انتخاب هوشمند اکانت AI` + corner `FLUXO / ۰۱` | Split 2-line `Lalezar` H1; line 2 carries accent color |
| `#need-finder` | `۰۱ · انتخاب سریع در ۳۰ ثانیه` | Compact display H2; mid-phrase `accent-text` span |
| `#products` | `۰۲ · کاتالوگ و مقایسه` | Compact display H2 (solid ink) + SR-only `<h2 id="catalog-title">` |
| `#bundles` | `پک‌های ترکیبی · ۳٪ تخفیف ویژه` | Compact display H2; second half `accent-text` span |
| `#faq` | `۰۳ · مسیر ساده خرید و پاسخ به سوالات` | Compact display H2; second half `accent-text` span |
| `#articles` | `۰۴ · راهنمای انتخاب` | Giant editorial H2 (`clamp(48px, 7.2vw, 100px)`); line 2 `accent-text` |

---

## 4. Container & Max-Width Geometry

| Element / Class | Max Width | Horizontal Padding | Alignment |
|---|---|---|---|
| `.site-container` | `1328px` | `var(--site-gutter)` (`clamp(20px, 4vw, 64px)`) | Centered (`margin-inline: auto`) |
| `.site-nav` | Full width (`100%`) | `clamp(20px, 3vw, 48px)` (`16px` at `<=540px`) | Flex `space-between` |
| `.flash-hero-content` | `1180px` | `28px` (`20px` at `<=700px`) | Centered box, **`text-align: right`** |
| `.hero-quick-picks` | `960px` | `0` | Centered |
| `.compare-tray` | `960px` | `14px 18px` (`12px` at `<=640px`) | Fixed centered (`inset: auto 16px 16px`) |
| `.compare-modal` | `min(100%, 960px)` | `16px–22px` inner | Centered overlay |
| `.faq-list` | `820px` | `0` | Centered |
| `.need-finder-header` | `720px` | `0` | Centered |
| `.catalog-heading-compact` / `.process-header` | `680px` | `0` | Centered |
| `.quick-search-modal` | `min(100%, 620px)` | `14px 18px` | Top-centered (`padding-top: min(12vh, 96px)`) |
| `.order-modal` (`PurchaseModal`) | `500px` | `20px 24px 24px` | Centered overlay |
| `.catalog-search` | `min(100%, 440px)` | — | Start-aligned in toolbar |
| `.floating-support-popover` | `min(290px, calc(100vw - 36px))` | `16px` | Anchored bottom-left |

---

## 5. Complete Responsive Breakpoint Matrix

Every media query affecting `/` from desktop down to `375px`:

| Breakpoint | Component / Section | Exact Layout Change |
|---|---|---|
| **Default (`>1024px`)** | All | Header `76px`, inline nav links, `blur(14px)`. Need goals `5 col`, Need picks `3 col`, Catalog `3 col`, Request banner `1fr 1.2fr`, Bundles `3 col`, Steps `3 col`, Articles `3 col`, Footer `1.5fr 1fr 1fr 1.1fr`. FloatingSupport shows icon + label. |
| **`<=1024px`** | Articles grid | `.home-article-grid` drops to `repeat(2, minmax(0, 1fr))`, `gap: 18px`. |
| **`<=1023px` or `(pointer: coarse)`** | GPU relief | `.hero-orbit-ring { box-shadow: none; will-change: auto; }`, `.hero-orbit-core { will-change: auto; }`, `.site-header` disables `backdrop-filter` and uses solid `var(--site-bg)`. |
| **`<=1000px`** | Header & Mobile menu | `.site-nav-links` hidden; `.menu-toggle` shown (`display: grid`). |
| **`<=1000px`** | Need goals | `.need-finder-goals` drops from `5 col` → `repeat(3, minmax(0, 1fr))`. |
| **`<=1000px`** | Need picks / Steps | `.need-finder-grid`, `.simple-steps-grid` drop from `3 col` → `repeat(2, minmax(0, 1fr))`. |
| **`<=1000px`** | Catalog / Bundles | `.catalog-grid` and `.bundle-grid` drop from `3 col` → `repeat(2, minmax(0, 1fr))`. |
| **`<=1000px`** | Request banner | `.catalog-request-banner` stacks `1fr`; `.catalog-request-form` becomes `1fr 1fr` with submit button spanning `grid-column: 1 / -1`. |
| **`<=1000px`** | Footer | `.footer-grid-4` drops from `4 col` → `repeat(2, minmax(0, 1fr))`. |
| **`<=768px`** | Header | Solid `background: var(--site-bg)` without `backdrop-filter`. |
| **`<=768px`** | Hero | `.flash-hero` sets `min-height: auto !important; padding: 104px var(--site-gutter) 44px !important;`. `.hero-quick-chip` shrinks to `padding: 7px 11px; font-size: 11px;`. |
| **`<=768px`** | Articles grid | `.home-article-grid` drops to `1fr`, `gap: 16px`; `.article-title` `16px`, `.article-content` `padding: 16px`. |
| **`<=768px`** | Request form | `.catalog-request-form` stacks to `1fr`. |
| **`<=768px`** | Floating support | Toggle label hidden; turns into `48×48` circular icon button. |
| **`<=700px`** | Hero copy & corners | `.flash-hero-content` `padding: 130px 20px 48px;` (overridden on vertical padding by `<=768px` rule in `rive-redesign.css`); `.flash-hero h1` `clamp(1.6rem, 5.5vw, 2.3rem); line-height: 1.3;`; `.flash-corner` `left: 20px; top: 100px; font-size: 9px;`. |
| **`<=640px`** | Need goals / grids | `.need-finder-goals` drops to `repeat(2, minmax(0, 1fr))`; `.need-finder-grid` and `.simple-steps-grid` drop to `1fr`. |
| **`<=640px`** | Compare tray | `.compare-tray` moves to `inset: auto 10px 10px; padding: 12px;`; `.compare-open-btn` becomes `width: 100%`; actions row becomes `space-between`. |
| **`<=540px`** | Header | `.site-nav` height `68px`, `gap: 10px`, `padding-inline: 16px`; `.site-wordmark` `15px`, symbol `30px`; `.nav-account` text pill hidden, `.nav-account-icon` shown; `.site-mobile-menu` shifts to `top: 68px`. |
| **`<=540px`** | Catalog | `.catalog-toolbar` stacks `flex-direction: column; align-items: stretch; gap: 16px;`; `.catalog-filters button` `padding-inline: 14px; font-size: 12px;`; `.catalog-grid` drops to `minmax(0, 1fr)`; `.catalog-card-link` `padding: 22px`. |
| **`<=540px`** | Editorial Guides | `.eyebrow` `12px`; `.editorial-heading h2` `clamp(42px, 12vw, 64px)`; `.editorial-heading p` `15px`. |
| **`<=540px`** | Quick search | `.quick-search-item-main strong` caps at `max-width: 160px`. |
| **`<=540px`** | Footer | `.footer-grid-4` stacks to `1fr`, `gap: 40px`, `padding-top: 56px`; `.footer-bottom-line` stacks vertically (`flex-direction: column`). |
| **`375px` (min target)** | All | Zero horizontal overflow; every card, pill, price, and RTL/LTR string wraps cleanly inside viewport. |

*(Note: Keep `.site-mobile-menu { display: none; }` at `@media (min-width: 1001px)` so resizing a drawer open on mobile never leaves it floating on desktop.)*
