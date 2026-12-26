import snapshot from "@/data/price-overrides.json";
import { Product } from "@/data/products";
import { getCatalogPriceOverrides } from "@/lib/api";

const SESSION_CACHE_KEY = "fluxo_live_prices_v2";
const SESSION_CACHE_TTL_MS = 30 * 60 * 1000;

let expiresAt = 0;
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
    expiresAt = parsed.ts + SESSION_CACHE_TTL_MS;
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
  if (resolvedPrices && Date.now() < expiresAt) return resolvedPrices;
  const fromSession = readSessionPrices();
  if (fromSession) {
    resolvedPrices = fromSession;
    return resolvedPrices;
  }
  return null;
}

export function invalidatePrices(): void {
  resolvedPrices = null;
  expiresAt = 0;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(SESSION_CACHE_KEY);
    } catch {
      /* sessionStorage optional */
    }
  }
}

export function fetchPrices(refresh = false): Promise<Record<string, number>> {
  if (inFlightPromise) return inFlightPromise;
  const cached = refresh ? null : getCachedLivePrices();
  if (cached) return Promise.resolve(cached);
  const win = window as Window & {
    __priceStart?: number;
    __priceRequest?: Promise<{ prices: Record<string, number> } | null>;
    __FLUXO_PRICES_MS__?: number;
  };
  const early =
    win.__priceStart !== undefined && performance.now() - win.__priceStart < 30000
      ? win.__priceRequest
      : undefined;
  delete win.__priceRequest;
  const started = performance.now();
  const snapshotMap = snapshot as Record<string, number>;
  const minValidCount = Math.max(1, Math.floor(Object.keys(snapshotMap).length * 0.8));

  async function confirmPrices(): Promise<Record<string, number>> {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        const result = await (attempt === 0 && early ? early : getCatalogPriceOverrides());
        if (!result?.prices) continue;
        const valid = Object.fromEntries(
          Object.entries(result.prices).filter(
            ([, value]) => typeof value === "number" && Number.isFinite(value) && value > 0,
          ),
        );
        if (Object.keys(valid).length < minValidCount) continue;
        const merged = { ...snapshotMap, ...valid };
        resolvedPrices = merged;
        expiresAt = Date.now() + SESSION_CACHE_TTL_MS;
        writeSessionPrices(merged);
        return merged;
      } catch {
        /* Fall back gracefully after bounded retries. */
      }
    }
    return {};
  }

  inFlightPromise = confirmPrices().finally(() => {
    if (!early) win.__FLUXO_PRICES_MS__ = performance.now() - started;
    inFlightPromise = null;
  });
  return inFlightPromise;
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
