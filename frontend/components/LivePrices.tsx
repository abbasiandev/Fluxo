import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchPrices, getCachedLivePrices, invalidatePrices } from '@/lib/live-prices';

type Prices = Record<string, number>;
const Context = createContext<{ prices: Prices | null; retry?: () => void }>({ prices: null });
export const usePrices = () => useContext(Context);

export function LivePrices({ children }: { children: ReactNode }) {
  // The first client render must match the static HTML, even on a warm visit.
  const [prices, setPrices] = useState<Prices | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () => {
      const cached = getCachedLivePrices();
      if (cached) return setPrices(cached);
      setPrices(null);
      fetchPrices().then(result => { if (active) setPrices(result); });
    };
    load();
    window.addEventListener('online', load);
    return () => { active = false; window.removeEventListener('online', load); };
  }, [attempt]);
  return <Context.Provider value={{ prices, retry: () => { invalidatePrices(); setAttempt(n => n + 1); } }}>
    {children}
  </Context.Provider>;
}

export function Amount({ value, slug }: { value: number; slug: string }) {
  const { prices } = usePrices();
  return <span className="live-amount">{prices?.[slug] ? value.toLocaleString('fa-IR') : prices ? 'ناموجود' : '…'}</span>;
}
