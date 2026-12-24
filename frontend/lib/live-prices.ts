import { Product } from "@/data/products";
import { getCatalogPriceOverrides } from "@/lib/api";

interface FluxoWindow extends Window {
  __FLUXO_PRICE_FETCH__?: Promise<Record<string, number>>;
}

const SESSION_CACHE_KEY = "fluxo_live_prices_v1";
const SESSION_CACHE_TTL_MS = 30 * 60 * 1000;

let resolvedPrices: Record<string, number> | null = null;
let inFlightPromise: Promise<Record<string, number>> | null = null;

function readSessionPrices(): Record<string, number> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { prices?: Record<string, number>; ts?: number };
    if (
      !parsed?.prices ||
      typeof parsed.prices !== "object" ||
      !parsed.ts ||
      Date.now() - parsed.ts >= SESSION_CACHE_TTL_MS
    ) {
      return null;
    }
    if (Object.keys(parsed.prices).length === 0) return null;
    return parsed.prices;
  } catch {
    return null;
  }
}

function writeSessionPrices(prices: Record<string, number>): void {
  if (typeof window === "undefined" || Object.keys(prices).length === 0) return;
  try {
    window.sessionStorage.setItem(
      SESSION_CACHE_KEY,
      JSON.stringify({ prices, ts: Date.now() }),
    );
  } catch {
    /* sessionStorage optional */
  }
}

export function getCachedLivePrices(): Record<string, number> | null {
  if (resolvedPrices) return resolvedPrices;
  const fromSession = readSessionPrices();
  if (fromSession) {
    resolvedPrices = fromSession;
    return resolvedPrices;
  }
  return null;
}

export async function waitForInitialLivePrices(
  timeoutMs = 2400,
): Promise<Record<string, number>> {
  const cached = getCachedLivePrices();
  if (cached) return cached;

  if (!inFlightPromise) {
    const win = typeof window !== "undefined" ? (window as FluxoWindow) : null;
    const bootstrapPromise = win?.__FLUXO_PRICE_FETCH__;
    const saveAndReturn = (prices?: Record<string, number> | null) => {
      const clean = prices && typeof prices === "object" ? prices : {};
      if (Object.keys(clean).length > 0) {
        resolvedPrices = clean;
        writeSessionPrices(clean);
      }
      return clean;
    };

    if (win && bootstrapPromise) {
      delete win.__FLUXO_PRICE_FETCH__;
      inFlightPromise = bootstrapPromise
        .then((prices) => {
          const clean = saveAndReturn(prices);
          if (Object.keys(clean).length > 0) return clean;
          return getCatalogPriceOverrides()
            .then(({ prices: fallbackPrices }) => saveAndReturn(fallbackPrices))
            .catch(() => ({}));
        })
        .catch(() =>
          getCatalogPriceOverrides()
            .then(({ prices: fallbackPrices }) => saveAndReturn(fallbackPrices))
            .catch(() => ({})),
        )
        .finally(() => {
          inFlightPromise = null;
        });
    } else {
      inFlightPromise = getCatalogPriceOverrides()
        .then(({ prices }) => saveAndReturn(prices))
        .catch(() => ({}))
        .finally(() => {
          inFlightPromise = null;
        });
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<Record<string, number>>((resolve) => {
    timer = setTimeout(() => resolve(getCachedLivePrices() || {}), timeoutMs);
  });

  try {
    const result = await Promise.race([inFlightPromise, timeoutPromise]);
    if (!resolvedPrices && Object.keys(result).length > 0) {
      resolvedPrices = result;
      writeSessionPrices(result);
    }
    return result;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function applyCatalogPriceOverrides(
  catalog: Product[],
  overrides: Record<string, number>,
): Product[] {
  return catalog.map((product) => {
    const price = overrides[product.slug];
    if (!Number.isFinite(price) || price <= 0) return product;

    const originalPrice =
      product.originalPrice && product.originalPrice > price
        ? product.originalPrice
        : null;

    return {
      ...product,
      price,
      originalPrice,
      hasDiscount: originalPrice !== null,
    };
  });
}

export async function loadLiveCatalog(catalog: Product[]): Promise<Product[]> {
  const cached = getCachedLivePrices();
  if (cached) return applyCatalogPriceOverrides(catalog, cached);
  const prices = await waitForInitialLivePrices();
  return applyCatalogPriceOverrides(catalog, prices);
}
