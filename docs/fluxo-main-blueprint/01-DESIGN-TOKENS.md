# 01 — Design Tokens, Fonts, Type Scale & Scales

All values below are extracted verbatim from `frontend/styles/rive-redesign.css`, `frontend/styles/globals.css`, `frontend/pages/_document.tsx`, `frontend/pages/_app.tsx`, `frontend/components/Layout/LivePriceGate.tsx`, and `frontend/components/Purchase/PurchaseModal.tsx`.

---

## 1. Canonical Public Tokens (`--site-*`)

These tokens govern the Header, Need Finder, Catalog, Smart Bundles, Process/FAQ, Guides, Footer, Floating Support, and Modals.

### Comparison Table: Dark (Default) vs Light (`data-theme="light"`)

| Token | Dark Default (`:root`) | Light Mode (`:root[data-theme='light']`) | Role |
|---|---|---|---|
| `color-scheme` | `dark` | `light` | Native browser scrollbar/form palette |
| `--site-bg` | `#050505` | `#faf9f5` | Page canvas and primary background |
| `--site-surface` | `#111111` | `#ffffff` | Cards, panels, modals, FAQ items, inputs |
| `--site-raised` | `#191919` | `#efeee8` | Nested boxes, badges, scope pills, summary rows, hover fills |
| `--site-ink` | `#f5f5f7` | `#171713` | Primary headings and body text |
| `--site-muted` | `#b0b0b8` | `#57574e` | Secondary copy, metadata, captions, inactive tabs |
| `--site-accent` | `#f4d548` | `#f4d548` (inherited) | Filled primary buttons, active tabs/pills, progress bar, accent badges |
| `--site-accent-text` | `#f4d548` | `#756000` | Accent text, links, eyebrows, borders, focus outlines (AA contrast on light!) |
| `--site-line` | `#292929` | `#d8d7ce` | 1px structural borders, dividers, tracks |
| `--site-header` | `rgba(5, 5, 5, .84)` | `rgba(250, 249, 245, .9)` | Fixed header glass surface (desktop) |
| `--site-glow` | `rgba(244, 213, 72, .09)` | `rgba(210, 180, 46, .1)` | Subtle warm radial glow behind editorial sections |
| `--site-display` | `'Lalezar', 'Vazirmatn', sans-serif` | inherited | Display H1/H2 headlines |
| `--site-body` | `'Vazirmatn', system-ui, sans-serif` | inherited | All UI copy, controls, H3, metadata |
| `--site-radius` | `20px` | inherited | Primary card/panel radius |
| `--site-shadow` | `0 30px 80px rgba(0, 0, 0, .2)` | `0 25px 70px rgba(35, 30, 12, .07)` | Restrained ambient depth (modals/popovers) |
| `--site-gutter` | `clamp(20px, 4vw, 64px)` | inherited | Horizontal container padding |
| `--site-section-space` | `clamp(80px, 11vw, 160px)` | inherited | Major editorial section vertical rhythm |

### Copy-Paste CSS Block

```css
:root {
  color-scheme: dark;
  --site-bg: #050505;
  --site-surface: #111111;
  --site-raised: #191919;
  --site-ink: #f5f5f7;
  --site-muted: #b0b0b8;
  --site-accent: #f4d548;
  --site-accent-text: #f4d548;
  --site-line: #292929;
  --site-header: rgba(5, 5, 5, .84);
  --site-glow: rgba(244, 213, 72, .09);
  --site-display: 'Lalezar', 'Vazirmatn', sans-serif;
  --site-body: 'Vazirmatn', system-ui, sans-serif;
  --site-radius: 20px;
  --site-shadow: 0 30px 80px rgba(0, 0, 0, .2);
  --site-gutter: clamp(20px, 4vw, 64px);
  --site-section-space: clamp(80px, 11vw, 160px);
}

:root[data-theme='light'] {
  color-scheme: light;
  --site-bg: #faf9f5;
  --site-surface: #ffffff;
  --site-raised: #efeee8;
  --site-ink: #171713;
  --site-muted: #57574e;
  --site-accent-text: #756000;
  --site-line: #d8d7ce;
  --site-header: rgba(250, 249, 245, .9);
  --site-glow: rgba(210, 180, 46, .1);
  --site-shadow: 0 25px 70px rgba(35, 30, 12, .07);
}
```

---

## 2. Hero / Flash Cascade Tokens (Live `fluxo.ir` Mode A)

These tokens come from `frontend/styles/globals.css` and are active inside `.flash-hero` on the live homepage:

| Token | Dark Default | Light Mode | Where Used on `/` |
|---|---|---|---|
| `--color-canvas` | `#070314` | `#f4f7fb` | `.flash-hero` background |
| `--color-text` | `#f7f4ff` | `#101526` | Hero H1 (when in light mode) |
| `--color-text-muted` | `#c7bdd8` | `#344158` | Hero lead paragraph |
| `--electric` | `#00f5ff` | `#00f5ff` | `.flash-kicker`, `.flash-corner.bottom`, primary CTA gradient start |
| `--violet` | `#8b5cf6` | `#8b5cf6` | Primary CTA gradient end |
| `--radius-sm` | `4px` | `4px` | `.flash-button.primary` border-radius |
| `--type-display` | `clamp(2.4rem, 6vw, 5.9rem)` | same | `.flash-hero h1` font-size |
| `--font-display` | `'Lalezar', 'Vazirmatn', system-ui, sans-serif` | same | `.flash-hero h1` font-family |

**Important Hero override in `rive-redesign.css`:**
- `.flash-hero-content h1 span` → `color: var(--site-accent-text)` (gold `#f4d548` dark / `#756000` light)
- `.flash-hero-content h1 span` also inherits from `globals.css`: `-webkit-text-stroke: 1px rgba(255,255,255,.8); text-shadow: 0 0 24px rgba(0,245,255,.24);` (note: in Light mode, consider disabling the white text-stroke & cyan shadow for crisp `#756000` legibility).
- `.flash-button.primary` → `background: linear-gradient(100deg, #00f5ff, #8b5cf6); color: #08031a; border: 0; border-radius: 4px;`
- `.flash-button.secondary` → `background: rgba(17, 17, 17, 0.55)` (light: `rgba(255, 255, 255, 0.85)`), `border: 1px solid var(--site-line); border-radius: 99px; color: var(--site-ink);`

---

## 3. Semantic & Functional Accent Palette

| Purpose | Dark Mode | Light Mode | Usage |
|---|---|---|---|
| **Primary CTA hover** | `#ffdf58` | `#ffdf58` | `.site-button:hover` |
| **Primary filled button ink** | `#171713` | `#171713` | High-contrast dark ink on `#f4d548` |
| **Hero gradient button ink** | `#08031a` | `#08031a` | High-contrast ink on `#00f5ff -> #8b5cf6` |
| **Savings / Success / Discount** | `#6ee7b7` | `#047857` | Bundle savings text, verified discount row, coupon success |
| **Error text** | `#fca5a5` | `#fca5a5` (use `#b91c1c` for light AA) | Form validation errors, unlisted-tool request error, invalid coupon |
| **Error surface** | `rgba(239, 68, 68, 0.14)` | same | Error callout background |
| **Error border** | `rgba(239, 68, 68, 0.4)` | same | Error callout border (`0.85` on invalid input border) |
| **Active gold soft tint** | `rgba(244, 213, 72, 0.08)` – `0.10` | same | `.order-code-banner`, selected plan variant |
| **Hero orbit core glow** | `radial-gradient(circle, rgba(244,213,72,0.24) 0%, rgba(118,87,255,0.14) 42%, transparent 70%)` | same | `.hero-orbit-core` |
| **Hero orbit ring A** | `border: 1px solid rgba(244, 213, 72, 0.34)` | same | Warm gold rotating ellipse |
| **Hero orbit ring B** | `border: 1px solid rgba(86, 224, 194, 0.26)` | same | Mint/teal counter-rotating ellipse |
| **Logo tile backing** | `#ffffff` | `#ffffff` | Always pure white behind third-party brand logos |
| **Modal backdrop overlay** | `rgba(0, 0, 0, 0.72)` – `0.74` | same | Compare modal (`0.74`), Purchase modal (`0.72`), Quick search (`0.72`) |
| **Article category badge** | `rgba(5, 5, 5, 0.78)` + `color: #f5f5f7` | same (over cover image) | Top-right badge on `ArticleCard` |
| **Live price toast (glass)** | `linear-gradient(145deg, rgba(18,24,38,0.72) 0%, rgba(15,23,42,0.62) 60%, rgba(45,212,191,0.16) 100%)`, border `rgba(255,255,255,0.22)`, text `#f8fafc` | `linear-gradient(145deg, rgba(255,255,255,0.84) 0%, rgba(241,245,249,0.74) 60%, rgba(45,212,191,0.16) 100%)`, border `rgba(15,23,42,0.14)`, text `#0f172a` | Bottom-center floating sync indicator |
| **Live price spinner** | Track `rgba(255,255,255,0.24)`, arcs `#2dd4bf` / `#38bdf8` | Track `rgba(15,23,42,0.16)`, arcs `#0d9488` / `#0284c7` | Loading state |
| **Live price fallback dot** | `#fbbf24` + `0 0 8px rgba(251,191,36,0.65)` | same | Fallback notice dot |
| **Live price action pill** | Text `#5eead4`, bg `rgba(45,212,191,0.18)`, border `rgba(45,212,191,0.45)` | Text `#0f766e`, bg `rgba(13,148,136,0.12)`, border `rgba(13,148,136,0.4)` | Retry button inside toast |
| **Active subtitle on gold fill** | `rgba(23, 23, 19, 0.78)` | same | Subtitle inside `.need-goal-btn.is-active` |

*(Also referenced in CSS for favicon/brand heritage: `#00f5ff` → `#8b5cf6` gradient diamond on `#070314` rounded-16 square.)*

---

## 4. Self-Hosted Font Loading

Both fonts are self-hosted as `.woff2` files in `frontend/public/fonts/`:
- `vazirmatn-arabic.woff2` (~45 KB, variable weight `100 900`)
- `lalezar-arabic.woff2` (~51 KB, weight `400`)

### Preload Tag (`_document.tsx` `<Head>`)
```html
<link
  rel="preload"
  href="/fonts/vazirmatn-arabic.woff2?v=2"
  as="font"
  type="font/woff2"
  crossOrigin="anonymous"
/>
```
*(Only `Vazirmatn` is preloaded for instant body/UI readability; `Lalezar` loads via `@font-face` with `font-display: swap`.)*

### `@font-face` Declarations (`globals.css`)
```css
@font-face {
  font-family: 'Vazirmatn';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url('/fonts/vazirmatn-arabic.woff2?v=2') format('woff2');
}

@font-face {
  font-family: 'Lalezar';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('/fonts/lalezar-arabic.woff2?v=2') format('woff2');
}
```

---

## 5. Complete Type Scale Matrix

| UI Role | Family | Weight | Font Size | Line Height | Letter Spacing | Color | Mobile Override |
|---|---|---|---|---|---|---|---|
| **Wordmark symbol (`F.`)** | `system-ui, sans-serif` | `800` | `34px` | `1` | `-4px` | `--site-ink` (dot: `--site-accent-text`) | `30px` at `<=540px` |
| **Wordmark label (`فلوکسو`)** | `--site-body` | `700` | `18px` | inherit | `0` | `--site-ink` | `15px` at `<=540px` |
| **Nav links** | `--site-body` | `400` | `14px` | inherit | `0` | `--site-ink` (active: `--site-accent-text`) | Hidden `<=1000px` |
| **Header Account pill** | `--site-body` | `600` | `13px` | inherit | `0` | `--site-accent-text` | Hidden `<=540px` (icon shown) |
| **Hero Kicker** | `ui-monospace, SFMono-Regular, monospace` | `400` | `11px` | inherit | `.12em` | `--electric` (`#00f5ff`) | — |
| **Hero H1** | `--font-display` (`Lalezar`) | `400` | `clamp(2.4rem, 6vw, 5.9rem)` | `1.16` | `-.02em` | `--color-text` | `clamp(1.6rem, 5.5vw, 2.3rem)`, LH `1.3` (`<=700px`) |
| **Hero Lead Paragraph** | `--site-body` | `400` | `clamp(1rem, 1.5vw, 1.2rem)` | `1.9` | `0` | `--color-text-muted` | — |
| **Hero Primary/Secondary CTA** | `--site-body` | `700` / `600` | `15px` / `14px` | inherit | `0` | `#08031a` / `--site-ink` | — |
| **Hero Corner Labels** | `ui-monospace, SFMono-Regular, monospace` | `400` | `11px` | inherit | `.12em` | `#938ba9` (top) / `--electric` (bottom) | `9px` (`<=700px`) |
| **Hero Trust Strip & Quick Chips** | `--site-body` | `400` (`700` price) | `12px` | inherit | `0` | `--site-muted` (link/chip: `--site-ink`) | Quick chip `11px` (`<=768px`) |
| **Section Eyebrow** | `--site-body` | `500` | `13px` | inherit | `0` | `--site-accent-text` | `12px` (`<=540px`) |
| **Need Finder H2** | `--site-display` (`Lalezar`) | `400` | `clamp(34px, 5vw, 60px)` | `1.35` | `0` | `--site-ink` | scales via clamp |
| **Catalog / Bundles / Process H2** | `--site-display` (`Lalezar`) | `400` | `clamp(32px, 4.8vw, 56px)` | `1.35` | `0` | `--site-ink` | scales via clamp |
| **Editorial Guides H2** | `--site-display` (`Lalezar`) | `400` | `clamp(48px, 7.2vw, 100px)` | `1.3` | `0` | `--site-ink` | `clamp(42px, 12vw, 64px)` (`<=540px`) |
| **Editorial Section Lead** | `--site-body` | `400` | `15px–18px` | `1.9–2` | `0` | `--site-muted` | `15px` (`<=540px`) |
| **Card H3 (Catalog / Need / Step / Article)** | `--site-body` | `700` | `17px` | `1.55–1.8` | `0` | `--site-ink` | Article `16px` (`<=768px`) |
| **Bundle Card H3** | `--site-body` | `700` | `19px` | inherit | `0` | `--site-ink` | — |
| **Request Banner H3** | `--site-body` | `700` | `20px` | inherit | `0` | `--site-ink` | — |
| **Catalog English Name** | `--site-body` | `400` | `12px` | inherit | `0` | `--site-accent-text` | — |
| **Card Body Description** | `--site-body` | `400` | `13px` | `1.9–1.95` | `0` | `--site-muted` | — |
| **Price Amount (Catalog)** | `--site-body` | `700` | `23px` (`span` unit: `12px`, `400`) | `1.5` | `0` | `--site-ink` | `tabular-nums` via `.live-amount` |
| **Price Amount (Need / Bundle)** | `--site-body` | `700` | `21px` / `22px` | inherit | `0` | `--site-ink` | — |
| **FAQ Summary** | `--site-body` | `600` | `15px` | inherit | `0` | `--site-ink` | — |
| **FAQ Answer** | `--site-body` | `400` | `14px` | `2` | `0` | `--site-muted` | — |
| **Filter / Scope Pills** | `--site-body` | `400` (`700` active) | `13px` | inherit | `0` | `--site-muted` (active `#171713`) | `12px` (`<=540px`) |
| **Micro Badges (`پرفروش`, `پیشنهاد اول`, `تخفیف`)** | `--site-body` | `700` (`400` discount) | `10px–11px` | inherit | `0` | `#171713` on gold / `--site-accent-text` outlined | — |
| **Step Number (`۰۱`–`۰۳`)** | `monospace` | `700` | `13px` | inherit | `0` | `--site-accent-text` | — |
| **Footer Heading** | `--site-body` | `600` | `14px` | `1.8` | `0` | `--site-ink` | — |
| **Footer Links / About / Bottom** | `--site-body` | `400` | `13px` / `12px` / `11px` | `2–2.3` | `0` | `--site-muted` | — |

---

## 6. Radius, Border, Spacing & Shadow Scales

### Border Radii
| Value | Applied To |
|---|---|
| `99px` / `999px` | `.site-button`, `.flash-button.secondary`, `.nav-account`, `.hero-trust-strip > *`, `.hero-quick-chip`, `.need-budget-pill`, `.catalog-search input`, `.catalog-sort select`, `.catalog-scope button`, `.catalog-filters button`, `.catalog-popular`, `.catalog-discount`, `.catalog-card-meta span`, `.need-role-badge`, `.need-top-pick-badge`, `.need-card-activation`, `.compare-chip`, `.compare-clear-btn`, `.bundle-savings-pill`, `.category-badge`, `.floating-support-toggle`, `.live-price-pill`, `.pay-button`, `.order-secondary-btn` |
| `22px` | `.compare-modal`, `.quick-search-modal`, `.order-modal` |
| `20px` (`--site-radius`) | `.need-pick-card`, `.catalog-card`, `.bundle-card`, `.simple-step-card`, `.article-card`, `.catalog-request-banner` |
| `18px` | `.compare-tray`, `.floating-support-popover` |
| `16px` | `.need-goal-btn`, `.faq-item`, `.catalog-request-success`, `.payment-summary` |
| `15px` | `.catalog-logo` (`62×62`) |
| `14px` | `.bundle-items-list`, `.quick-search-results li a`, `.order-code-banner` |
| `12px` | `.catalog-request-form input`, `.floating-support-link`, `.terms-checkbox-label`, `.order-logo-wrap`, `.order-optional-fields input`, `.coupon-apply-btn` |
| `10px` | `.compare-toggle-btn`, `.bundle-logos img`, `.order-error-msg` |
| `8px–9px` | `.skip-link`, `.compare-col-head img`, `.quick-search-item-main img`, `.footer-enamad img` |
| `6px` | `.hero-quick-chip img` |
| `4px` (`--radius-sm`) | `.flash-button.primary` |
| `50%` | `.hero-orbit-core`, `.hero-orbit-ring-*`, `.site-icon-button`, `.live-price-spinner` |

### Spacing Foundation (4px Base)
- `8px`: micro gap (icon↔label, badge clusters, chip internals)
- `12px`: metadata rows, nav actions, FAQ item gap, goal grid gap
- `16px–18px`: card internal grouping, card grid gap (mobile/need/steps)
- `20px–24px`: card padding (`22px`–`24px`), catalog/bundle/article grid gap, toolbar gap
- `28px–36px`: section header bottom margin, request banner padding, bundle CTA spacing
- `40px–48px`: footer column gap, steps-to-FAQ gap, request banner top margin
- `clamp(48px, 7vw–8vw, 88px–108px)`: Need Finder, Smart Bundles, Process/FAQ vertical padding
- `clamp(80px, 11vw, 160px)` (`--site-section-space`): Catalog section, Guides bottom padding

---

## 7. Complete Z-Index Stack

| Layer | `z-index` | Element |
|---|---|---|
| Base page content | `0` | `.route-content-layer` |
| Hero backdrop rings & canvas | `1` | `.flash-fallback` |
| Hero editorial text & CTAs | `2` | `.flash-hero-content`, `.category-badge` |
| Hero corner telemetry | `3` | `.flash-corner` |
| Floating live-price toast | `60` | `.live-price-toast-wrap` (`LivePriceGate`) |
| Floating support button/popover | `930` | `.floating-support` |
| Fixed compare tray | `950` | `.compare-tray` |
| Fixed header | `1000` | `.site-header` |
| Route progress bar & Skip link | `2000` | `.route-progress-bar`, `.skip-link` |
| Purchase modal overlay | `9999` | `.modal-overlay` (`PurchaseModal`) |
| Compare table modal overlay | `10000` | `.compare-modal-overlay` |
| Quick search modal overlay | `10050` | `.quick-search-overlay` |

---

## 8. Theme Persistence & Anti-FOUC Bootstrap

### `<head>` Meta Tags (`_app.tsx`)
```html
<meta name="theme-color" content="#070a0d" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#faf9f5" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#070a0d" />
```

### Blocking Inline Theme Script (`_document.tsx` `<Head>`)
Run synchronously before body paint so returning light-mode users never see a dark flash:
```html
<script>
  try {
    document.documentElement.dataset.theme =
      localStorage.getItem('fluxo-theme') === 'light' ? 'light' : 'dark';
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
</script>
```
- **Default theme:** Always `'dark'` unless `localStorage['fluxo-theme'] === 'light'`.
- **Toggle behavior (`NavigationBar.tsx`):** Sets `document.documentElement.dataset.theme` to `'light'` or `'dark'` and writes the same key to `localStorage` inside a `try/catch`.
- **Hydration safety:** Put `suppressHydrationWarning` on `<html lang="fa" dir="rtl" suppressHydrationWarning>`.
