import { Product } from "@/data/products";
import { getCatalogPriceOverrides } from "@/lib/api";

const CACHE_KEY = "fluxo_live_prices_v1";
const CACHE_TTL_MS = 5 * 60 * 1000;

let inFlightPromise: Promise<Record<string, number>> | null = null;
let memoryCache: { prices: Record<string, number>; ts: number } | null = null;

function readSessionCache(): Record<string, number> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { prices?: Record<string, number>; ts?: number };
    if (!parsed || typeof parsed.ts !== "number" || !parsed.prices) return null;
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.prices;
  } catch {
    return null;
  }
}

function writeSessionCache(prices: Record<string, number>): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ prices, ts: Date.now() }));
  } catch {
    /* Storage can be unavailable in restricted contexts. */
  }
}

async function fetchLivePriceMap(): Promise<Record<string, number>> {
  const now = Date.now();
  if (memoryCache && now - memoryCache.ts <= CACHE_TTL_MS) {
    return memoryCache.prices;
  }
  const session = readSessionCache();
  if (session) {
    memoryCache = { prices: session, ts: now };
    return session;
  }
  if (!inFlightPromise) {
    inFlightPromise = getCatalogPriceOverrides()
      .then(({ prices }) => {
        const clean = prices || {};
        memoryCache = { prices: clean, ts: Date.now() };
        writeSessionCache(clean);
        return clean;
      })
      .finally(() => {
        inFlightPromise = null;
      });
  }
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

export async function loadLiveCatalog(catalog: Product[]): Promise<Product[]> {
  const prices = await fetchLivePriceMap();
  return applyCatalogPriceOverrides(catalog, prices);
}
