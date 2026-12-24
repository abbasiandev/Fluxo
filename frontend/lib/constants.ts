export const SITE_DOMAIN = "fluxo.ir";
export const SITE_URL = `https://${SITE_DOMAIN}`;
export const BRAND_NAME_FA = "فلوکسو";
export const BRAND_NAME_EN = "Fluxo";

export const SUPPORT_USERNAME = "fluxosupport";
export const SUPPORT_URL = `https://t.me/${SUPPORT_USERNAME}`;
export const SUPPORT_EMAIL = `support@${SITE_DOMAIN}`;
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;
export const SUPPORT_PHONE = "09360220590";
export const SUPPORT_PHONE_TEL = `tel:${SUPPORT_PHONE.replace(/\s+/g, "")}`;
export const SUPPORT_PHONE_E164 = `+98${SUPPORT_PHONE.replace(/^0/, "")}`;
export const SUPPORT_HOURS_LABEL = "۱۱:۳۰ الی ۱۹:۳۰";

export const DELIVERY_MODE_LABEL = "تحویل دیجیتال پس از هماهنگی";
export const WITHDRAWAL_DAYS_LABEL = "۷ روز کاری";
export const REFUND_WINDOW_LABEL = "۴۸ تا ۷۲ ساعت کاری";
export const COMPLAINT_SLA_LABEL = "حداکثر ۲۴ ساعت کاری";

export const ROUTES = {
  terms: "/terms",
  policy: "/policy",
  privacy: "/policy#privacy",
  contact: "/contact",
  about: "/about",
  products: "/products",
  trackOrder: "/account#track",
} as const;

export const ENAMAD_ID = "8347083";
export const ENAMAD_CODE = "5NJ2iqw687f8Z2ma89dqajBIgCH5Ukrj";
export const ENAMAD_ISSUED_AT = "۱۴۰۵/۰۸/۰۳";
export const ENAMAD_VALID_UNTIL = "۱۴۰۶/۰۸/۰۳";
export const ENAMAD_LOGO_URL = `https://trustseal.enamad.ir/logo.aspx?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}`;
export const ENAMAD_VERIFY_URL = `https://trustseal.enamad.ir/?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}`;

// Official verbatim Enamad trustseal snippet copied unmodified from the Enamad panel.
// Do NOT add extra attributes (no rel="noopener", aria-label, width, height, id, etc.).
export const ENAMAD_OFFICIAL_HTML = `<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}' alt='' style='cursor:pointer' code='${ENAMAD_CODE}'></a>`;

/**
 * Single Source of Truth (SSOT) for seller identity, contact details,
 * and Enamad certificate profile (id: 8347083).
 */
export const BUSINESS_PROFILE = {
  brandNameFa: BRAND_NAME_FA,
  brandNameEn: BRAND_NAME_EN,
  domain: SITE_DOMAIN,
  siteUrl: SITE_URL,
  enamadId: ENAMAD_ID,
  enamadCode: ENAMAD_CODE,
  enamadIssuedAt: ENAMAD_ISSUED_AT,
  enamadValidUntil: ENAMAD_VALID_UNTIL,
  enamadVerifyUrl: ENAMAD_VERIFY_URL,
  phone: SUPPORT_PHONE,
  phoneHref: SUPPORT_PHONE_TEL,
  phoneE164: SUPPORT_PHONE_E164,
  email: SUPPORT_EMAIL,
  emailHref: SUPPORT_MAILTO,
  telegramUsername: SUPPORT_USERNAME,
  telegramUrl: SUPPORT_URL,
  supportHours: SUPPORT_HOURS_LABEL,
  activityScope:
    "عرضه و فعال‌سازی اشتراک‌های قانونی، اکانت‌های هوش مصنوعی و سرویس‌های دیجیتال",
};

export const TOP_PRODUCT_SLUGS = [
  "chatgpt-plus",
  "claude-pro",
  "gemini-advanced",
  "cursor-pro",
  "spotify-premium",
] as const;

export const FOOTER_POPULAR_SLUGS = [
  "chatgpt-plus",
  "claude-pro",
  "gemini-advanced",
  "cursor-pro",
  "leonardo-ai-pro",
  "spotify-premium",
] as const;

export const FOOTER_POPULAR_ITEMS = [
  { slug: "chatgpt-plus", nameEn: "ChatGPT Plus" },
  { slug: "claude-pro", nameEn: "Claude Pro (Anthropic)" },
  { slug: "gemini-advanced", nameEn: "Google Gemini Advanced" },
  { slug: "cursor-pro", nameEn: "Cursor Pro AI IDE" },
  { slug: "leonardo-ai-pro", nameEn: "Leonardo AI Pro" },
  { slug: "spotify-premium", nameEn: "Spotify Premium" },
] as const;
