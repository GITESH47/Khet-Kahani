'use client';

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';

export function ShopMap({ latitude, longitude, label }: { latitude: number; longitude: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || !ref.current) return;
    const element = ref.current;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    void import('leaflet').then((L) => {
      if (cancelled) return;
      const map = L.map(element, { scrollWheelZoom: false }).setView([latitude, longitude], 15);
      dispose = () => map.remove();
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      });
      tiles.on('tileerror', () => setFailed(true)).addTo(map);
      L.circleMarker([latitude, longitude], { radius: 9, color: '#04351d', fillColor: '#FFCB05', fillOpacity: 1 }).addTo(map);
    }).catch(() => { if (!cancelled) setFailed(true); });

    return () => { cancelled = true; dispose?.(); };
  }, [latitude, longitude, open]);

  return (
    <div className="mt-3">
      {!open && <button type="button" className="button button-outline" onClick={() => setOpen(true)}>{label}</button>}
      {open && <div ref={ref} role="region" aria-label={label} className="relative isolate z-0 h-64 w-full rounded-lg border border-forest/15" />}
      {failed && <p className="muted text-sm"><a className="underline" href="https://www.openstreetmap.org/fixthemap">OpenStreetMap</a></p>}
    </div>
  );
}
