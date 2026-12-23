export const SITE_URL = "https://fluxo.ir";
export const SUPPORT_USERNAME = "fluxosupport";
export const SUPPORT_URL = `https://t.me/${SUPPORT_USERNAME}`;
export const SUPPORT_EMAIL = "support@fluxo.ir";
export const SUPPORT_HOURS_LABEL = "همه‌روزه ۹ تا ۲۳";
export const DELIVERY_TIME_LABEL = "۱۵ تا ۶۰ دقیقه";
export const MAX_DELIVERY_SLA_LABEL = "حداکثر ۲۴ ساعت";

export const ENAMAD_ID = "8347083";
export const ENAMAD_CODE = "5NJ2iqw687f8Z2ma89dqajBIgCH5Ukrj";
export const ENAMAD_LOGO_URL = `https://trustseal.enamad.ir/logo.aspx?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}`;
export const ENAMAD_VERIFY_URL = `https://trustseal.enamad.ir/?id=${ENAMAD_ID}&Code=${ENAMAD_CODE}`;

/**
 * Centralized seller identity config — keep strictly synchronized with the
 * official Enamad certificate profile (id: 8347083). Empty optional fields
 * are omitted from display until exact certificate values are supplied.
 */
export const BUSINESS_PROFILE = {
  brandNameFa: "فلوکسو",
  brandNameEn: "Fluxo",
  domain: "fluxo.ir",
  enamadId: ENAMAD_ID,
  ownerName: "",
  phone: "",
  address: "",
  email: SUPPORT_EMAIL,
  supportHours: SUPPORT_HOURS_LABEL,
  activityScope:
    "عرضه و فعال‌سازی اشتراک‌ها و اکانت‌های قانونی سرویس‌های هوش مصنوعی و ابزارهای دیجیتال",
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
