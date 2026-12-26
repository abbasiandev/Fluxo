import { useRouter } from 'next/router';
import { LivePriceGate } from './Layout/LivePriceGate';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { fetchPrices, getCachedLivePrices, invalidatePrices } from '@/lib/live-prices';

type Prices = Record<string, number>;
export type PriceStatus = 'idle' | 'loading' | 'live' | 'fallback';

interface LivePricesContextValue {
  prices: Prices | null;
  status: PriceStatus;
  retry: () => void;
  ensureLivePrices: () => Promise<Prices | null>;
}

const Context = createContext<LivePricesContextValue>({
  prices: null,
  status: 'idle',
  retry: () => undefined,
  ensureLivePrices: async () => null,
});

export const usePrices = () => useContext(Context);

export function LivePrices({
  active = true,
  children,
}: {
  active?: boolean;
  children: ReactNode;
}) {
  const route = useRouter().asPath.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  // Initial SSR and first client render must match with zero blocking overlay.
  const [prices, setPrices] = useState<Prices | null>(null);
  const [status, setStatus] = useState<PriceStatus>('idle');
  const [dismissed, setDismissed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const statusRef = useRef<PriceStatus>('idle');
  statusRef.current = status;

  const runSync = useCallback((isMounted: () => boolean) => {
    // A stored price may be displayed while revalidating, but is not a live quote.
    const cached = getCachedLivePrices();
    if (cached) setPrices(cached);
    setStatus('loading');
    setDismissed(false);
    const uiTimer = window.setTimeout(() => {
      if (isMounted() && statusRef.current === 'loading') {
        setStatus('fallback');
      }
    }, 4000);

    fetchPrices(true).then((result) => {
      window.clearTimeout(uiTimer);
      if (!isMounted()) return;
      if (result && Object.keys(result).length > 0) {
        setPrices(result);
        setStatus('live');
      } else {
        setStatus('fallback');
      }
    });

    return () => {
      window.clearTimeout(uiTimer);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    const cleanup = runSync(() => mounted);
    return () => {
      mounted = false;
      cleanup();
    };
  }, [active, attempt, route, runSync]);

  useEffect(() => {
    if (!active) return;
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setAttempt(n => n + 1);
    };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    const onOnline = () => {
      if (statusRef.current !== 'fallback') return;
      fetchPrices(true).then((result) => {
        if (!mounted) return;
        if (result && Object.keys(result).length > 0) {
          setPrices(result);
          setStatus('live');
        }
      });
    };
    window.addEventListener('online', onOnline);
    return () => {
      mounted = false;
      window.removeEventListener('online', onOnline);
    };
  }, [active]);

  const retry = useCallback(() => {
    invalidatePrices();
    setDismissed(false);
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  const ensureLivePrices = useCallback(async (): Promise<Prices | null> => {
    if (statusRef.current === 'live' && prices && Object.keys(prices).length > 0) {
      return prices;
    }
    const result = await fetchPrices(true);
    if (result && Object.keys(result).length > 0) {
      setPrices(result);
      setStatus('live');
      return result;
    }
    setStatus('fallback');
    return null;
  }, [prices]);

  const value = useMemo(
    () => ({ prices, status, retry, ensureLivePrices }),
    [prices, status, retry, ensureLivePrices],
  );

  return (
    <Context.Provider value={value}>
      {children}
      {active && !dismissed && (status === 'loading' || status === 'fallback') && (
        <LivePriceGate
          status={status}
          retry={retry}
          onDismiss={() => setDismissed(true)}
        />
      )}
    </Context.Provider>
  );
}

export function Amount({ value }: { value: number; slug: string }) {
  const { prices, status } = usePrices();
  const syncing = status === 'loading' && !prices;
  return (
    <span className={syncing ? 'live-amount is-syncing' : 'live-amount'}>
      {value.toLocaleString('fa-IR')}
    </span>
  );
}
