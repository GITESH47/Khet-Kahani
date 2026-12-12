'use client';

import { useEffect, useRef } from 'react';

export function ViewImpression({ kind, id }: { kind: 'farmer' | 'seed' | 'shop'; id: string }) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = marker.current;
    if (!element || !('IntersectionObserver' in window)) return;

    const key = `khet-visited:${kind}:${id}`;
    const observer = new IntersectionObserver((changes) => {
      if (!changes.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();

      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
      } catch { /* Storage can be unavailable. */ }
      const params = new URLSearchParams({ kind, id });
      void fetch(`/api/views?${params}`, { method: 'POST', keepalive: true }).catch(() => {});
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [kind, id]);

  return <span ref={marker} className="block h-px w-px" aria-hidden="true" />;
}
