import { Product } from "@/data/products";
import { getCatalogPriceOverrides } from "@/lib/api";

let resolvedPrices: Record<string, number> | null = null;
let inFlightPromise: Promise<Record<string, number>> | null = null;

export function getCachedLivePrices(): Record<string, number> | null {
  return resolvedPrices;
}

export async function waitForInitialLivePrices(
  timeoutMs = 4500,
): Promise<Record<string, number>> {
  if (resolvedPrices) return resolvedPrices;

  if (!inFlightPromise) {
    inFlightPromise = getCatalogPriceOverrides()
      .then(({ prices }) => {
        const clean = prices || {};
        resolvedPrices = clean;
        return clean;
      })
      .catch(() => ({}))
      .finally(() => {
        inFlightPromise = null;
      });
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<Record<string, number>>((resolve) => {
    timer = setTimeout(() => resolve(resolvedPrices || {}), timeoutMs);
  });

  try {
    const result = await Promise.race([inFlightPromise, timeoutPromise]);
    if (!resolvedPrices && Object.keys(result).length > 0) {
      resolvedPrices = result;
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
  const prices = await waitForInitialLivePrices();
  return applyCatalogPriceOverrides(catalog, prices);
}
