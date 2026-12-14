'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LocateFixed } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const labels = {
  hi: { find: 'मेरे पास की दुकानें', wait: 'स्थान देख रहे हैं…', fallback: 'स्थान उपलब्ध नहीं है। जिला या इलाका चुनें।' },
  en: { find: 'Find nearby shops', wait: 'Getting location…', fallback: 'Location is unavailable. Choose a district or locality to continue.' },
};

export function NearbyShops({ locale }: { locale: Locale }) {
  const router = useRouter();
  const t = labels[locale];
  const [state, setState] = useState<'idle' | 'pending' | 'unavailable'>('idle');
  function locate() {
    if (!navigator.geolocation) { setState('unavailable'); return; }
    setState('pending');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const url = new URL(window.location.href);
      url.searchParams.delete('page');
      url.searchParams.set('nearLat', coords.latitude.toFixed(6));
      url.searchParams.set('nearLon', coords.longitude.toFixed(6));
      router.push(`${url.pathname}${url.search}`);
    }, () => setState('unavailable'), { maximumAge: 60_000, timeout: 10_000 });
  }

  return (
    <div className="my-3">
      <button type="button" className="button button-outline" onClick={locate} disabled={state === 'pending'}>
        <LocateFixed size={18} aria-hidden="true" /> {state === 'pending' ? t.wait : t.find}
      </button>
      {state === 'unavailable' && <p className="mt-2 muted" role="status">{t.fallback}</p>}
    </div>
  );
}
