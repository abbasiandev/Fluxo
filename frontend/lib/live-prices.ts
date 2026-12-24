import snapshot from "@/data/price-overrides.json";
import { Product } from "@/data/products";
import { getCatalogPriceOverrides } from "@/lib/api";

// Only share a just-confirmed response across immediate client navigations.
let expiresAt = 0;
let resolvedPrices: Record<string, number> | null = null;
let inFlightPromise: Promise<Record<string, number>> | null = null;

export function getCachedLivePrices() {
  return Date.now() < expiresAt ? resolvedPrices : null;
}

export function invalidatePrices() {
  resolvedPrices = null;
  expiresAt = 0;
}

export function fetchPrices(): Promise<Record<string, number>> {
  const cached = getCachedLivePrices();
  if (cached) return Promise.resolve(cached);
  if (inFlightPromise) return inFlightPromise;
  const win = window as Window & {
    __priceStart?: number;
    __priceRequest?: Promise<{prices: Record<string, number>} | null>;
    __FLUXO_PRICES_MS__?: number;
  };
  const early = win.__priceStart !== undefined && performance.now() - win.__priceStart < 30000
    ? win.__priceRequest : undefined;
  delete win.__priceRequest;
  const started = performance.now();
  async function confirmPrices(): Promise<Record<string, number>> {
    // One bounded retry, including a failed pre-hydration request. Never navigate.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 450));
      try {
        const result = await (attempt === 0 && early ? early : getCatalogPriceOverrides());
        if (!result?.prices) continue;
        const valid = Object.fromEntries(Object.entries(result.prices)
          .filter(([, value]) => Number.isFinite(value) && value > 0));
        if (!Object.keys(snapshot).every(slug => valid[slug] > 0)) continue;
        resolvedPrices = valid;
        expiresAt = Date.now() + 30000;
        return valid;
      } catch { /* Show the in-place retry button after the final attempt. */ }
    }
    return {};
  }
  inFlightPromise = confirmPrices()
    .finally(() => {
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
