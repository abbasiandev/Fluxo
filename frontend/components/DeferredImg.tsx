import React, { useEffect, useRef, useState } from 'react';

const BLANK_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export interface DeferredImgProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  eagerAfterLoad?: boolean;
  rootMargin?: string;
}

/**
 * Prevents below-the-fold and decorative images from firing before window.load
 * (Chromium expands loading="lazy" margins to 1250–2500px on 3G), so the browser
 * progress bar and tab spinner finish promptly on slow mobile/desktop networks.
 */
export function DeferredImg({
  src,
  eagerAfterLoad = false,
  rootMargin = '220px',
  decoding = 'async',
  ...rest
}: DeferredImgProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let observer: IntersectionObserver | undefined;

    const activate = () => {
      if (!cancelled) setActive(true);
    };

    const startWatching = () => {
      if (cancelled) return;
      if (eagerAfterLoad || typeof IntersectionObserver !== 'function') {
        activate();
        return;
      }
      const el = imgRef.current;
      if (!el) {
        activate();
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            activate();
          }
        },
        { rootMargin },
      );
      observer.observe(el);
    };

    if (document.readyState === 'complete') {
      startWatching();
    } else {
      window.addEventListener('load', startWatching, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', startWatching);
      observer?.disconnect();
    };
  }, [eagerAfterLoad, rootMargin, src]);

  return (
    <img
      ref={imgRef}
      src={active ? src : BLANK_PIXEL}
      data-src={active ? undefined : src}
      decoding={decoding}
      {...rest}
    />
  );
}

export default DeferredImg;
