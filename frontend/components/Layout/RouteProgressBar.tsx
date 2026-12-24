import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

export function RouteProgressBar() {
  const router = useRouter();
  const [active, setActive] = useState(false);

  useEffect(() => {
    let finishTimer: ReturnType<typeof setTimeout> | undefined;

    const handleStart = (url: string) => {
      const cleanNext = url.split('#')[0].split('?')[0];
      const cleanCurrent = router.asPath.split('#')[0].split('?')[0];
      if (cleanNext === cleanCurrent) return;
      if (finishTimer) clearTimeout(finishTimer);
      setActive(true);
    };

    const handleDone = () => {
      if (finishTimer) clearTimeout(finishTimer);
      finishTimer = setTimeout(() => setActive(false), 180);
    };

    router.events.on('routeChangeStart', handleStart);
    router.events.on('routeChangeComplete', handleDone);
    router.events.on('routeChangeError', handleDone);

    return () => {
      if (finishTimer) clearTimeout(finishTimer);
      router.events.off('routeChangeStart', handleStart);
      router.events.off('routeChangeComplete', handleDone);
      router.events.off('routeChangeError', handleDone);
    };
  }, [router]);

  return (
    <div
      className={`route-progress-bar ${active ? 'is-active' : ''}`}
      aria-hidden="true"
    />
  );
}

export default RouteProgressBar;
