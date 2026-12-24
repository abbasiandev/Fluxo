import { useEffect, useState } from 'react';
import Router from 'next/router';

export function RouteProgressBar() {

  const [active, setActive] = useState(false);

  useEffect(() => {
    let finishTimer: ReturnType<typeof setTimeout> | undefined;

    const handleStart = (url: string) => {
      const cleanNext = url.split('#')[0].split('?')[0];
      const cleanCurrent = Router.asPath.split('#')[0].split('?')[0];
      if (cleanNext === cleanCurrent) return;
      if (finishTimer) clearTimeout(finishTimer);
      setActive(true);
      finishTimer = setTimeout(() => setActive(false), 12000);
    };

    const handleDone = () => {
      if (finishTimer) clearTimeout(finishTimer);
      finishTimer = setTimeout(() => setActive(false), 80);
    };

    Router.events.on('routeChangeStart', handleStart);
    Router.events.on('routeChangeComplete', handleDone);
    Router.events.on('routeChangeError', handleDone);

    return () => {
      if (finishTimer) clearTimeout(finishTimer);
      Router.events.off('routeChangeStart', handleStart);
      Router.events.off('routeChangeComplete', handleDone);
      Router.events.off('routeChangeError', handleDone);
    };
  }, []);

  return (
    <div
      className={`route-progress-bar ${active ? 'is-active' : ''}`}
      aria-hidden="true"
    />
  );
}

export default RouteProgressBar;
