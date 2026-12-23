# Fluxo Competitor Analysis, UX Overhaul & USD Pricing Strategy

Date: 2026-12-23 (2 Dey 1405)  
Branch: `feat/ux-strategy-usd-pricing`  
Benchmarked Competitors: `pixevel.com`, `faralicense.ir`

> **Internal Strategy Document Only.** Never reference competitor brands (`pixevel.com`, `faralicense.ir`, `پیکسول`, `فرالایسنس`) inside `frontend/` source code, public JSON overlays, or API responses.

---

## 1. Competitor Comparison Matrix

| Dimension | Fluxo (Before) | Pixevel (`pixevel.com`) | Faralicense (`faralicense.ir`) | Fluxo (After This Branch) |
|---|---|---|---|---|
| **First-Impression UX** | WebGL hero followed by 10.8 viewports of scroll-story (`3 × 360vh`) before any catalog or price appears | Mobile-first storefront with immediate top-seller shortcuts & quick category access | Immediate discounted AI catalog above the fold with delivery tags | Tight WebGL hero + 2 CTAs + 3 trust badges → instant 30-second interactive **NeedFinder** right below the hero |
| **Need-to-Selection Journey** | Passive scroll reading with no interactive filtering by goal | Broad multi-vertical catalog (AI, games, gift cards, Telegram) | Product-grid browsing without guided goal selection | **Interactive 2-step NeedFinder** (5 user goals → top 3 matched accounts with live prices & role badges) |
| **Side-by-Side Comparison** | None | Not available | Not available | **Unique Fluxo Advantage:** Compare up to 3 accounts side by side (price, duration, activation type, warranty, top 3 features) + price sort |
| **Conversion / Purchase Flow** | Dead-end `PurchaseModal` with fake disabled gateways (`idpay-logo.svg` missing, "پرداخت آنلاین هنوز در دسترس نیست") | Automated checkout, wallet, membership tiers | Direct purchase flow with instant / personal email badges | Pre-filled **instant Telegram order CTA** (zero friction) + optional phone login for account tracking |
| **Product Detail Page** | Hero, features, 4 generic steps; `specifications` never rendered; no FAQ or alternatives | Clear pricing, buying checklists, delivery expectations | Clear activation method, warranty note, discount framing | Renders 2×2 **Specifications grid**, product **FAQ accordion**, **3 similar alternatives** with live prices, and dual CTAs |
| **Trust, Warranty & Policies** | Footer had `"به‌زودی"` for Privacy & Terms; leftover old brand (`سابیکس`) in 80 products | Enamad + Zarinpal, explicit Privacy, Refund, Wallet & Subscription policies | Warranty badge, multi-channel support (chat, phone, Telegram) | Real **`/policy` page** (Activation, Warranty & Refund, Privacy), Enamad, 3-step How-It-Works, homepage FAQ, 100% clean Fluxo branding |
| **Pricing Transparency** | Static fallback prices; partial reference sync (60/80 matched) | Daily USD-indexed Toman pricing | Mixed shared/personal pricing with steep promotional tags | **80/80 products priced via daily USD rate + 5% markup** (rounded to 1,000 Toman), live-synced with Telegram-ready prices |

---

## 2. Top UX & Sales Gaps Identified & Fixed

1. **Scroll friction before shopping:** Replacing `ScrollStory` (three `360vh` scroll-jacked chapters) on `/` with the interactive `NeedFinder` removes 10+ screens of friction and immediately answers *"Which AI account fits my goal?"*
2. **No structured comparison:** Both competitors force users to open tabs to compare accounts. Adding a compare toggle on cards + sticky bottom Compare Tray + responsive Comparison Modal directly delivers Fluxo's core promise.
3. **Broken/dead-end purchase modal:** Users clicking the main product CTA hit a message saying online payment wasn't ready and a broken IDPay image. Replacing it with a one-tap pre-filled Telegram order button removes purchase anxiety and turns intent into immediate conversations.
4. **Missing trust signals & policy pages:** Replacing `"به‌زودی"` footer links with `/policy` (Activation Rules, Warranty & Refund, Privacy) and adding a homepage 3-step How-It-Works + 5-question FAQ closes the trust gap with `pixevel.com` and `faralicense.ir`.
5. **Incomplete product pages:** Rendering `specifications`, contextual FAQs, and 3 similar alternatives keeps users moving toward a confident final selection instead of bouncing.
6. **Leftover legacy branding:** All `"۲۴ ساعته توسط کارشناسان سابیکس"` entries in `frontend/data/products.ts` are replaced with consistent Fluxo branding.

---

## 3. Refined Brand Slogan

### Original
> "Fluxo transforms the process of choosing an AI account into a simple path: identify your needs, compare your options, and make your choice with confidence."

### Recommended Winner (Active on Homepage & Metadata)
- **Hero Headline (Persian):**
  **انتخاب هوشمند اکانت AI، ساده، شفاف و مطمئن.**
- **Sub-slogan (Persian):**
  **نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید.**
- **English Equivalent:**
  *"Pinpoint your need, compare side by side, and get your AI account with transparent pricing and guaranteed activation."*

### Scored Alternatives
| Style | Headline (FA) | Sub-slogan (FA) | Conversion Clarity | Brand Voice | Simplicity |
|---|---|---|---|---|---|
| **Winner (Balanced & Actionable)** | انتخاب هوشمند اکانت AI، ساده، شفاف و مطمئن. | نیازتان را مشخص کنید، ابزارها را کنار هم بسنجید و اکانت اصلی را با قیمت شفاف و ضمانت فعال‌سازی انتخاب کنید. | 9.5/10 | 9.5/10 | 9.5/10 |
| **Short / Punchy** | هوش مصنوعیِ درست را سریع انتخاب کنید. | بدون سردرگمی بین ده‌ها ابزار؛ مقایسه شفاف، قیمت روز و تحویل مطمئن. | 9.0/10 | 8.5/10 | 10/10 |
| **Conversion / Trust-First** | اکانت اصلی هوش مصنوعی، با قیمت شفاف و ضمانت. | نیازتان را انتخاب کنید، گزینه‌ها را مقایسه کنید و در چند دقیقه فعال‌سازی را شروع کنید. | 9.5/10 | 8.0/10 | 9.0/10 |
| **Editorial / Flow** | از نیاز تا انتخاب، در یک جریان روان. | فلوکسو مقایسه و انتخاب اکانت هوش مصنوعی را ساده، روشن و مطمئن می‌کند. | 7.5/10 | 9.5/10 | 9.0/10 |

---

## 4. Daily USD Exchange Rate + 5% Markup Pricing Strategy

- **Verified Tehran Free-Market USD Rate (2026-12-23 / 2 Dey 1405):** `288,100 – 290,900 Toman` → Baseline **`289,000 Toman / USD`**
- **Markup Formula:** `round_to_1000(usd_base × daily_usd_rate × 1.05)`
  - Effective multiplier at baseline: `289,000 × 1.05 = 303,450 Toman per $1`
- **Live Sync Behavior (`backend/scripts/sync_prices.py`):**
  1. Fetches daily USD rate from `USD_RATE_SOURCE_URL` (defaults to TGJU public indicator endpoint; auto-converts Rial → Toman; validates bounds `50,000–2,000,000`; gracefully falls back to `USD_TO_TOMAN_RATE` env var on failure).
  2. Applies `PRICE_MARKUP_PERCENT` (`5.0%` default) to matched reference prices.
  3. Fills every unmatched catalog slug from `backend/scripts/usd_pricing.json` using `usd_base × usd_rate × (1 + markup_percent / 100)` so **80/80 catalog products** remain freshly priced.
  4. Never leaks source URLs, competitor names, or raw HTML to the frontend or database.

### Flagship Competitive Benchmark (Toman, rounded to 1,000)

| Product (`slug`) | USD Base | Old Fluxo Price | New Fluxo (`289k × 1.05`) | Competitor Range (`pixevel.com` / `faralicense.ir`) | Positioning |
|---|---|---|---|---|---|
| `chatgpt-plus` | `$20.00` | 5,399,000 | **6,069,000** | 599K shared – 5.4M+ personal (Faralicense) / 2.79M+ Go starter (Pixevel) | Transparent official `$20` personal-tier parity; add starter/shared tier later if competing on low entry price |
| `claude-pro` | `$20.00` | 4,599,000 | **6,069,000** | 6,440,000 Pro/KYC (Pixevel) / 1.999M–4.599M alt/shared (Faralicense) | **Cheaper than Pixevel by ~371,000 Toman** |
| `cursor-pro` | `$20.00` | 5,999,000 | **6,069,000** | Official `$20` tier | Competitive personal-tier parity |
| `suno-ai-pro` | `$10.00` | 3,999,000 | **3,034,000** | 3,399,000 (Faralicense) | **Cheaper than Faralicense by ~365,000 Toman** |
| `leonardo-ai-pro` | `$12.00` | 3,999,000 | **3,641,000** | Official `$12` starter creator tier | **~358,000 Toman cheaper than old Fluxo** |
| `runway-gen3-pro` | `$15.00` | 4,999,000 | **4,552,000** | Official `$15` Standard tier | **~447,000 Toman cheaper than old Fluxo** |
| `kimi-ai-pro` | `$18.00` | 5,399,000 | **5,462,000** | ~5.4M benchmark | Parity with daily USD adjustment |
| `higgsfield-ai-cinema` | `$14.50` | 4,399,000 | **4,400,000** | ~4.4M benchmark | Parity with daily USD adjustment |
| `grok-ai` | `$26.00` | 7,999,000 | **7,890,000** | 959K shared – ~8M personal (Faralicense) | Competitive personal-tier pricing |
| `tradingview-pro` | `$26.00` | 7,999,000 | **7,890,000** | ~8M benchmark | ~109,000 Toman lower than old Fluxo |
| `gemini-advanced` | `$5.50` | 1,499,000 | **1,669,000** | 2,399,000 (Faralicense) | **Cheaper than Faralicense by ~730,000 Toman** |
| `canva-pro` | `$0.95` | 299,000 | **288,000** | 99K–299K (Faralicense) | Competitive regional pricing |
| `spotify-premium` | `$3.30` | 999,000 | **1,001,000** | ~999K benchmark | Parity with USD index |
| `youtube-premium` | `$6.50` | 1,990,000 | **1,972,000** | ~1.99M benchmark | Competitive regional pricing |
| `netflix-premium` | `$0.95` | 280,000 | **288,000** | ~280K–300K benchmark | Competitive shared/regional tier |
| `telegram-premium` | `$11.00` | 3,399,000 | **3,338,000** | ~3.4M benchmark | ~61,000 Toman lower than old Fluxo |

---

## 5. Next Conversion Milestones (Post-Branch)
- Add explicit **Shared vs. Personal** variant selector on `chatgpt-plus`, `claude-pro`, and `grok-ai` to capture budget shoppers searching for 599K–2.8M starter options without eroding personal-tier margins.
- Enable live Zarinpal online checkout once merchant verification completes, keeping instant Telegram order as a fast fallback.
- Add automated daily cron calling `/api/v1/admin/prices/sync` (or `python -m scripts.sync_prices --usd-only --apply`) so Toman prices track USD volatility automatically.
