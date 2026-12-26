# Fluxo Main Page (`fluxo.ir/`) — AI Design Blueprint Pack

> **Source snapshot:** `fluxo.ir` homepage (`/`) — branch `feat/ux-improvements`, commit `a64069a`  
> **Purpose:** A complete, self-contained, AI-agent-ready specification so **any** AI coding agent can reproduce the exact visual design system, layout rhythm, typography, themes, animations, RTL behavior, and interactive components of the `fluxo.ir` main page on other pages or separate websites.  
> **Important note:** This blueprint documents the **exact rendered main page (`/`),** derived directly from the authoritative source files in this repository. It does not require inspecting legacy/unused files (`apple-design-system.ts`, `ScrollStory.tsx`, `OrbitalScene.tsx`, etc.).

---

## 1. File Index & Recommended Reading Order

| # | File | What It Contains |
|---|---|---|
| `00` | [`00-MASTER-PROMPT.md`](./00-MASTER-PROMPT.md) | This file: reading order, copy-paste AI prompts (English & Persian), Visual DNA rules, live cascade disclosure, anti-patterns, and acceptance checklist. |
| `01` | [`01-DESIGN-TOKENS.md`](./01-DESIGN-TOKENS.md) | Exact Dark & Light CSS tokens, Hero/Flash cascade tokens, semantic accents, self-hosted fonts (`Lalezar` + `Vazirmatn`), full type scale matrix, spacing/radius/shadow/z-index scales, and anti-FOUC theme bootstrap. |
| `02` | [`02-PAGE-ARCHITECTURE.md`](./02-PAGE-ARCHITECTURE.md) | Document shell hierarchy, ASCII full-page wireframe, indexed eyebrow rhythm (`۰۱`–`۰۴`), container max-width geometry, and complete responsive breakpoint matrix (`1440px` down to `375px`). |
| `03` | [`03-HERO-AND-NAVIGATION.md`](./03-HERO-AND-NAVIGATION.md) | `RouteProgressBar`, fixed `NavigationBar` + scroll-spy + exact inline SVGs, mobile drawer, `QuickSearchModal` (`Ctrl+K`), `WebGLHero` layer-by-layer spec + GPU orbital CSS rings, 4-column `Footer` + `TrustSeal`, and `FloatingSupport`. |
| `04` | [`04-SECTIONS-AND-COMPONENTS.md`](./04-SECTIONS-AND-COMPONENTS.md) | `NeedFinder` (`#need-finder`), `Catalog` + `Product3DCard` + Compare Tray/Modal + `#request-tool` banner, `SmartBundles` + `PurchaseModal`, 3-step process + native `<details>` FAQ, Editorial Guides + `ArticleCard`, and `LivePrices` / `LivePriceGate` toast. |
| `05` | [`05-MOTION-RTL-A11Y-PERF.md`](./05-MOTION-RTL-A11Y-PERF.md) | Keyframe animations, GPU relief on mobile/coarse pointer, `prefers-reduced-motion` rules, RTL/LTR isolation rules, arrows, focus/ARIA accessibility contract, `content-visibility`, `DeferredImg`, and perceived-speed patterns. |
| `06` | [`06-COPY-AND-CONTENT-PATTERN.md`](./06-COPY-AND-CONTENT-PATTERN.md) | Persian editorial voice, slot-by-slot content/character budgets for adapting this layout to any brand, and canonical TypeScript data schemas. |
| `07` | [`07-STARTER-CSS-REFERENCE.md`](./07-STARTER-CSS-REFERENCE.md) | Clean, standalone, zero-legacy CSS stylesheet synthesizing the full `fluxo.ir` main-page look (ready to copy into any target project). |

**Recommended order for an AI agent:** Read `00` → `01` → `02` → `03` → `04` → `05` → `06`, then copy/adapt CSS from `07`.

---

## 2. Copy-Paste Master Prompt (English)

Paste the block below into any AI coding agent alongside this folder:

```text
You are a senior frontend engineer tasked with building/unifying a website (or page) so its visual design, layout architecture, typography, animations, themes, and UX match the exact look and feel of the fluxo.ir main page (`/`).

Before writing ANY code, read all files in `docs/fluxo-main-blueprint/` in order:
1. 00-MASTER-PROMPT.md (Visual DNA, live cascade disclosure, anti-patterns)
2. 01-DESIGN-TOKENS.md (dark/light tokens, fonts, type scale, z-index)
3. 02-PAGE-ARCHITECTURE.md (shell, section rhythm, container widths, breakpoints)
4. 03-HERO-AND-NAVIGATION.md (progress bar, header, quick search, hero orbits, footer, floating support)
5. 04-SECTIONS-AND-COMPONENTS.md (need finder, catalog/cards/compare, bundles/modal, steps/FAQ, guides, live toast)
6. 05-MOTION-RTL-A11Y-PERF.md (keyframes, reduced motion, RTL/BiDi, ARIA, mobile GPU relief)
7. 06-COPY-AND-CONTENT-PATTERN.md (voice, word/char budgets, TypeScript data shapes)
8. 07-STARTER-CSS-REFERENCE.md (clean standalone CSS foundation)

Strict rules:
- Preserve the target site's own brand name, domain, products/services, copy, logos, and backend endpoints — do NOT copy Fluxo's brand text, Enamad ID, or phone number.
- Reproduce Fluxo's visual system 1:1: `--site-*` dark/light tokens (`#050505` editorial canvas, `#111111` flat bordered surfaces, `#191919` raised controls, `#f4d548` warm gold accent / `#756000` in light mode, `#292929` hairline borders), `Lalezar` for display headlines, `Vazirmatn` for body/UI, `20px` card radii, `99px` pill controls, numbered eyebrows (`۰۱`–`۰۴`), zero-JS CSS orbital hero rings, and quiet editorial spacing.
- Follow the Hero layer rule documented in Section 4 of `00-MASTER-PROMPT.md`: default to the exact live `fluxo.ir` hero contrast (`#070314` cosmic canvas + cyan/violet gradient primary CTA + gold H1 accent + gold/mint orbital rings) unless I explicitly ask you to harmonize the hero CTA to pure gold `#f4d548`.
- Do NOT introduce generic SaaS blue/indigo card gradients, heavy drop shadows on grid cards, nested interactive buttons inside `<a>` cards, or unverified marketing claims.
- Verify dark mode, light mode, reduced motion, and responsive layouts at 375px, 768px, and 1280px with zero horizontal overflow and proper `dir="ltr"` isolation on Latin names, URLs, phones, emails, and codes.
```

---

## 3. Copy-Paste Master Prompt (Persian / فارسی)

```text
به عنوان یک مهندس ارشد فرانت‌اند، ظاهر، ساختار، تایپوگرافی، انیمیشن‌ها، تم روشن/تاریک و سیستم طراحی این وبسایت/صفحه را دقیقاً مطابق صفحه اصلی fluxo.ir پیاده‌سازی و یکپارچه کن.

پیش از نوشتن هرگونه کد، تمام فایل‌های پوشه `docs/fluxo-main-blueprint/` را به ترتیب بخوان (از 00-MASTER-PROMPT.md تا 07-STARTER-CSS-REFERENCE.md).

قوانین الزامی:
۱. نام برند، دامنه، محصولات، متون، لوگوها و اطلاعات تماس مربوط به سایت مقصد را حفظ کن و هرگز متن یا شناسه‌های برند فلوکسو را کپی نکن.
۲. سیستم بصری `--site-*` فلوکسو را عیناً پیاده کن: پس‌زمینه ادیتوریال تیره `#050505`، کارت‌های مسطح `#111111` با بوردر خطی ۱ پیکسلی `#292929` (بدون سایه شلوغ)، سطوح برجسته `#191919`، رنگ تاکیدی طلایی `#f4d548` (در تم روشن `#756000`)، فونت `Lalezar` فقط برای تیترهای نمایشی، فونت `Vazirmatn` برای متن و کنترل‌ها، شعاع کارت `20px`، دکمه‌های کپسولی `99px` و تیترهای شماره‌دار (`۰۱` تا `۰۴`).
۳. ساختار هیرو را طبق بخش ۴ فایل `00-MASTER-PROMPT.md` دقیقاً مطابق نسخه زنده `fluxo.ir` بساز (بوم کیهانی `#070314`، حلقه‌های مداری CSS با انیمیشن GPU بدون نیاز به JS، دکمه اصلی گرادینت فیروزه‌ای/بنفش و اسپن طلایی تیتر) — مگر اینکه صراحتاً بخواهم دکمه هیرو هم به طلایی `#f4d548` یکدست شود.
۴. تمام متن‌های لاتین، شماره‌ها، ایمیل‌ها، لینک‌ها و کدهای پیگیری را با `dir="ltr"` ایزوله کن و هیچ دکمه یا لینک تعاملی را داخل تگ `<a>` کارت‌ها تودرتو نکن.
۵. حتماً در دو تم تاریک و روشن و در عرض‌های 375px، 768px و 1280px (همراه با `prefers-reduced-motion`) بدون اسکرول افقی تست و تحویل بده.
```

---

## 4. Exact Live Cascade Disclosure (Why the Hero Looks Distinct)

Because `frontend/pages/_app.tsx` imports `globals.css` **first** and `rive-redesign.css` **second**, the live `fluxo.ir` main page intentionally (through CSS cascade history) renders **two coordinated visual zones**:

| Zone | Canvas | Primary Accent | Primary CTA | Corner Radius |
|---|---|---|---|---|
| **Hero (`#home`, `.flash-hero`)** | `--color-canvas` `#070314` (light: `#f4f7fb`) from `globals.css` | Gold `#f4d548` H1 accent span + Gold/Mint orbital rings (`rive-redesign.css`) + Cyan `#00f5ff` kicker/corner telemetry (`globals.css`) | `.flash-button.primary`: `linear-gradient(100deg, #00f5ff, #8b5cf6)`, dark ink `#08031a`, `4px` radius | `4px` (primary CTA), `99px` (secondary CTA, trust pills, quick chips) |
| **Header, Need Finder, Catalog, Bundles, Process/FAQ, Guides, Footer, Floating Support** | `--site-bg` `#050505` (light: `#faf9f5`) from `rive-redesign.css` | Warm Gold `--site-accent` `#f4d548` (light text: `#756000`) | `.site-button`: solid `#f4d548`, hover `#ffdf58`, dark ink `#171713`, `99px` pill | `20px` (cards), `16px–18px` (sub-cards/FAQ), `99px` (pills) |

### Two Faithful Implementation Modes

- **Mode A — Exact 1:1 Live Replica (Default):** Keep the Hero's cosmic `#070314` canvas, cyan monospace `.flash-kicker` / `.flash-corner`, `4px`-radius cyan→violet gradient primary CTA, gold H1 accent `<span>`, gold/mint orbital rings, and frosted secondary pill CTA. Everything else uses pure `--site-*` gold/obsidian tokens.
- **Mode B — Harmonized Pure Gold Editorial (Optional):** If the user asks for 100% single-accent unity across the entire page, switch `.flash-hero` canvas to `var(--site-bg)`, `.flash-kicker`/`.flash-corner` to `var(--site-accent-text)`, and `.flash-button.primary` to `.site-button` (`background: var(--site-accent); color: #171713; border-radius: 99px`).

### Two Known Source Quirks (Fixed in `07-STARTER-CSS-REFERENCE.md`)

1. **`globals.css` global `!important` input rule:** Raw `globals.css` has `input, select, textarea { background: rgba(10,5,30,.8) !important; color: #f7f4ff !important; border-color: rgba(0,245,255,.2) !important; }`. On `fluxo.ir`, `.catalog-search input` overrides this with its own `!important`, while un-overridden controls (like `<select>` in `.catalog-sort`, inputs inside `.catalog-request-form`, or `<textarea>` in modals) risk inheriting dark purple/cyan tints in light mode. **Always omit that global `!important` rule in clean builds** (already removed in `07-STARTER-CSS-REFERENCE.md`).
2. **`.hero-trust-strip span::before` duplicate checkmark:** `rive-redesign.css` defines `.hero-trust-strip span::before { content: '✓'; ... }` earlier in the file (line ~510) and later adds inline `<svg>` checkmarks inside the `<span>` tags (line ~903) without clearing `content: none`. In clean builds, omit the `::before` pseudo-element because every trust pill already includes a crisp `15px` inline SVG icon.

---

## 5. Visual DNA Checklist (10 Non-Negotiable Rules)

1. **Quiet dark editorial canvas:** `#050505` body / `#070314` hero in dark mode; warm paper `#faf9f5` / `#f4f7fb` in light mode — never harsh pure `#000000` cards or cold `#ffffff` dark-mode surfaces.
2. **One warm primary signal:** `#f4d548` (dark) / `#756000` text (light) drives active states, eyebrows, focus rings, links, badges, and primary editorial buttons.
3. **Display vs Body font split:** `Lalezar` (`400`) exclusively for H1/H2 display statements; `Vazirmatn` (`100–900`) for all H3, body, cards, nav, prices, and controls.
4. **Hairline structure, not shadow soup:** Grid cards sit flat on `--site-surface` (`#111111` / `#ffffff`) with `1px solid var(--site-line)` (`#292929` / `#d8d7ce`) and **zero default drop shadow**. Elevation comes from border color shift to `--site-accent-text` and a subtle `translateY(-2px to -3px)`.
5. **Generous spacing & max-width discipline:** Main grid container is `1328px` wide with responsive gutters `clamp(20px, 4vw, 64px)` and generous vertical padding (`clamp(48px, 8vw, 160px)`).
6. **Numbered editorial rhythm:** Major sections open with a centered `.eyebrow` (`۰۱ · ...`, `۰۲ · ...`, `۰۳ · ...`, `۰۴ · ...`).
7. **Shape language:** Cards are `20px` radius (`--site-radius`), nested panels/FAQ/modals are `16px–22px`, and controls/filters/chips/editorial CTAs are `99px` full pills.
8. **Brand logos on crisp white tiles:** Even in dark mode, third-party logos always sit inside clean `#fff` rounded squares (`border-radius: 6px–15px` with padding) so dark/transparent SVGs stay legible.
9. **Instant zero-JS Hero orbits:** The Hero backdrop renders two slowly counter-rotating orbital ovals + a breathing radial core via pure GPU-composited CSS `@keyframes` — no Three.js download blocking first paint.
10. **True RTL + BiDi precision:** `<html lang="fa" dir="rtl">`, logical CSS (`padding-inline`, `margin-inline`, `border-inline-start`), Persian digits & dates for UI copy, explicit `dir="ltr"` on English names, emails, phones, domains, and tracking codes.

---

## 6. Explicit Anti-Patterns ("NEVER DO")

- **NEVER** replace flat `#111111` / `1px solid #292929` cards with glassy blue/indigo/purple gradients.
- **NEVER** use `Lalezar` for paragraphs, form labels, nav links, buttons, or small card titles (`H3`).
- **NEVER** add `letter-spacing` to Persian words — reserve tracking strictly for Latin labels (`FLUXO`, `F.`, tracking codes).
- **NEVER** hard-code `#f5f5f7` or `#111111` directly into reusable components; always reference `--site-*` tokens so Light mode (`[data-theme='light']`) stays legible (≥ 4.5:1 contrast).
- **NEVER** nest a `<button>` inside an `<a>` card wrapper (keep compare/purchase controls in a sibling `.catalog-card-controls` div).
- **NEVER** leave `backdrop-filter: blur(...)` enabled on fixed headers or heavy glow shadows on mobile (`<=1023px` / `pointer: coarse`).
- **NEVER** invent fake scarcity timers, fake star ratings, fake customer counts, or fake "payment successful" states.
- **NEVER** forget `min-width: 0` on grid/flex children wrapping mixed Persian/English strings.

---

## 7. Final Acceptance Checklist (For Any Target Site)

- [ ] Both `Dark` (default) and `Light` (`data-theme="light"`) themes render cleanly with no flash of wrong theme (inline anti-FOUC script in `<head>`).
- [ ] `Lalezar` and `Vazirmatn` `.woff2` fonts load with `font-display: swap`; `Vazirmatn` is preloaded.
- [ ] Zero horizontal overflow at `375px`, `768px`, `1000px`, `1280px`, and `1440px`.
- [ ] Fixed header collapses cleanly at `<=1000px` (`76px` desktop, `68px` at `<=540px`); Escape closes mobile menu, quick search, compare modal, and order modal.
- [ ] All interactive targets have `>=44px` height on touch/primary controls (`38px–40px` acceptable only on secondary chips/toggles as noted).
- [ ] Visible `:focus-visible` outline (`3px solid var(--site-accent-text); outline-offset: 5px`).
- [ ] `prefers-reduced-motion: reduce` pauses all hero orbit animations, disables smooth scrolling, and removes hover transforms.
- [ ] Skip link `#main-content` exists and focuses `<main id="main-content" tabIndex={-1}>`.
- [ ] All inline brand logos sit on crisp white tiles and all external/Latin values carry `dir="ltr"`.
