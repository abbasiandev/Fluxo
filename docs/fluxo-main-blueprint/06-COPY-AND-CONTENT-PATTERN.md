# 06 — Editorial Voice, Content Budgets & Data Schemas

Use this guide when applying the `fluxo.ir` main-page layout to **another product, SaaS, store, or service website** so headings wrap properly, card heights stay balanced, and the copy feels identically calm and trustworthy.

---

## 1. Editorial Voice & UX Principles

- **Decision before conversion:** Every section answers *which option fits my need and why*, before asking for payment or signup.
- **Journey metaphor:** `نیاز → مقایسه → انتخاب` (Need → Compare → Choose).
- **Calm, factual tone:** Short Persian sentences, concrete benefits, transparent pricing and delivery facts. Zero hype words, zero countdown urgency timers, zero invented review counts or percentages.
- **Consistent brand substitution:** Keep the layout skeleton and token names (`--site-*`), replace every brand string, domain, logo, product list, FAQ, legal link, phone, email, and trust badge with the target business's verified data.

---

## 2. Slot-by-Slot Content & Length Budget

| Section / Slot | Count | Exact `fluxo.ir` Pattern | Recommended Length Budget (New Site) |
|---|---|---|---|
| **Wordmark** | 1 | `F.` + `فلوکسو` | 1–2 letter monogram + `.` + short brand name (≤ 12 chars) |
| **Top Nav Links** | 4 | Home, Catalog, Guides, Support | 4 concise links (1–2 words each) + 1 Account/CTA pill |
| **Hero Kicker** | 1 | `FLUXO / انتخاب هوشمند اکانت AI` | `BRAND / 3–5 words` (≤ 38 chars) |
| **Hero H1** | 2 lines | Line 1 neutral / Line 2 gold accent | 3–5 words per line (total ≤ 45 chars) |
| **Hero Lead** | 1 | 1 crisp sentence explaining the flow | 15–22 words (≤ 130 chars) |
| **Hero CTAs** | 2 | Primary (jump to picker) + Secondary (all items) | 2–5 words each |
| **Hero Trust Pills** | 4 | Trust badge, activation, guarantee, transparent pricing | 2–4 words each |
| **Hero Quick Chips** | 5 | Top 5 flagship items + price | Short EN/FA name + numeric price |
| **Need Finder Goals** | 5 | Title + 1-line subtitle | Title: 2–3 words; Subtitle: 5–8 words (≤ 55 chars) |
| **Need Finder Budgets** | 4 | All + 3 price tiers | 2–4 words each |
| **Need Finder Picks** | 3 | Role pill + activation chip + 2 feature bullets | Role: 2–4 words; Bullets: 4–8 words each |
| **Catalog Initial Limit** | 12 (3×4) | Search + sort + 2 scopes + category pills | Card title ≤ 45 chars; Description 1–2 lines (≤ 130 chars) |
| **Card Meta Pills** | 2 | Activation type + delivery time | 2–4 words each |
| **Unlisted Request Banner** | 1 | Title + 1-line promise + 2 inputs | Title ≤ 40 chars; Promise ≤ 85 chars |
| **Smart Bundles** | 3 | 2 paired items + % discount + savings | Title: 3–4 words; Subtitle: 10–15 words |
| **Process Steps** | 3 | `۰۱`, `۰۲`, `۰۳` + H3 + 1 sentence | H3: 2–4 words; Copy: 12–18 words |
| **FAQ Accordion** | 5 | Native `<details>` Q&A | Question ≤ 70 chars; Answer 1–2 sentences (≤ 220 chars) |
| **Editorial Guides** | 3 | 16:9 cover + badge + H3 + excerpt + meta | H3 clamps at 2 lines; Excerpt clamps at 3 lines |
| **Footer Columns** | 4 | Brand/contact, Top 6 items, 6 policy/info links, Trust seal | Mission paragraph ≤ 180 chars |

---

## 3. Canonical TypeScript Data Schemas

Bind your target website's data into these exact shapes so every component from `03` and `04` works cleanly:

```ts
export interface Product {
  id: number;
  name: string;           // Persian title
  nameEn: string;         // Official English name (rendered dir="ltr")
  slug: string;           // URL-safe unique slug
  brandLogoPath: string;  // Rendered on a crisp white tile
  category: string;       // Mapped through a single display-label dictionary
  price: number;          // Numeric price in Toman (formatted with toLocaleString('fa-IR'))
  originalPrice?: number | null;
  hasDiscount: boolean;
  duration: string;       // e.g. '۱ ماه (قابل تمدید)'
  description: string;    // 1–2 factual lines
  features: string[];     // 3–6 verified bullet capabilities
  specifications: { label: string; value: string }[];
  popular?: boolean;
}

export interface NeedOption {
  id: string;
  label: string;          // 2–3 words
  subtitle: string;       // 5–8 words
  fallbackCategories: Product['category'][];
  picks: {
    slug: string;
    role: string;         // Shown in .need-role-badge
  }[];
}

export interface BundleDefinition {
  id: string;
  title: string;
  subtitle: string;
  productSlugs: [string, string];
  discountPercent: number;
  highlightBadge: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface ArticlePreview {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  category: 'guide' | 'tutorial' | 'news' | 'comparison';
  imagePath: string;      // 16:9 cover image
  readTime: number;       // Minutes
  publishDate: string;    // ISO date formatted via Intl.DateTimeFormat('fa-IR')
}

export interface BusinessProfile {
  brandNameFa: string;
  brandNameEn: string;
  domain: string;
  siteUrl: string;
  phone: string;
  phoneHref: string;
  email: string;
  emailHref: string;
  telegramUrl?: string;
  supportHours: string;
  trustSeal?: {
    id: string;
    verifyUrl: string;
    officialHtml: string;
  };
}
```
