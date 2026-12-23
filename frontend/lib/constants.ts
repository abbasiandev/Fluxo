export const SITE_URL = "https://fluxo.ir";
export const SUPPORT_USERNAME = "fluxosupport";
export const SUPPORT_URL = `https://t.me/${SUPPORT_USERNAME}`;
export const SUPPORT_PHONE = "09360220590";
export const SUPPORT_EMAIL = "oscarpopy91@gmail.com";
export const SUPPORT_HOURS_LABEL = "۱۱:۳۰ الی ۱۹:۳۰";
export const DELIVERY_TIME_LABEL = "۱۵ تا ۶۰ دقیقه";
export const MAX_DELIVERY_SLA_LABEL = "حداکثر ۲۴ ساعت";
export const REFUND_WINDOW_LABEL = "۴۸ تا ۷۲ ساعت کاری";
export const COMPLAINT_SLA_LABEL = "حداکثر ۲۴ ساعت کاری";

export const ENAMAD_ID = "8347083";
export const ENAMAD_CODE = "5NJ2iqw687f8Z2ma89dqajBIgCH5Ukrj";
export const ENAMAD_ISSUED_AT = "۱۴۰۵/۰۸/۰۳";
export const ENAMAD_VALID_UNTIL = "۱۴۰۶/۰۸/۰۳";
export const ENAMAD_LOGO_URL = `https://trustseal.enamad.ir/logo.aspx?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}`;
export const ENAMAD_VERIFY_URL = `https://trustseal.enamad.ir/?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}`;

/**
 * Centralized seller identity config — strictly synchronized with the
 * official Enamad certificate profile (id: 8347083).
 */
export const BUSINESS_PROFILE = {
  brandNameFa: "فلوکسو",
  brandNameEn: "Fluxo",
  domain: "fluxo.ir",
  enamadId: ENAMAD_ID,
  enamadIssuedAt: ENAMAD_ISSUED_AT,
  enamadValidUntil: ENAMAD_VALID_UNTIL,
  phone: SUPPORT_PHONE,
  email: SUPPORT_EMAIL,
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
