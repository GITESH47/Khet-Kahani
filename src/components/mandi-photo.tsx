'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import type { Locale } from '@/lib/i18n';
import { mandiMessages } from '@/lib/mandi/messages';

export function MandiPhoto({ src, locale }: { src: string; locale: Locale }) {
  const t = mandiMessages[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const [scale, setScale] = useState(1);
  return (
    <>
      <button type="button" className="button button-outline" onClick={() => dialog.current?.showModal()}>{t.open}</button>
      <dialog ref={dialog} className="m-auto max-h-[95dvh] w-[95vw] max-w-5xl rounded-lg bg-white p-3 backdrop:bg-black/65" aria-label={t.photo}>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <button className="button button-outline" type="button" onClick={() => dialog.current?.close()}>{t.close}</button>
          <label className="flex items-center gap-2">{t.zoom}
            <input type="range" min={1} max={4} step={0.25} value={scale} onChange={(event) => setScale(Number(event.target.value))} />
          </label>
        </div>
        <div className="max-h-[76dvh] overflow-auto">
          <Image src={src} alt={t.photo} width={1200} height={900} unoptimized className="h-auto max-w-none" style={{ width: `${scale * 100}%` }} />
        </div>
      </dialog>
    </>
  );
}

export function ShareMandi({ path, locale }: { path: string; locale: Locale }) {
  return <button className="button button-outline" type="button" onClick={() => {
    const link = new URL(path, window.location.origin).href;
    window.open(`https://wa.me/?text=${encodeURIComponent(link)}`, '_blank', 'noopener,noreferrer');
  }}>{mandiMessages[locale].share}</button>;
}


export function CopyMandiLink({ path, locale }: { path: string; locale: Locale }) {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState('');
  const label = locale === 'hi' ? 'लिंक कॉपी करें' : 'Copy link';
  return <div>
    <button className="button button-outline" type="button" onClick={async () => {
      const url = new URL(path, window.location.origin).href;
      try { await navigator.clipboard.writeText(url); setCopied(true); }
      catch { setFallback(url); }
    }}>{label}</button>
    {copied && <span className="ml-2" role="status">{locale === 'hi' ? 'लिंक कॉपी हो गया' : 'Link copied'}</span>}
    {fallback && <input className="field" aria-label={label} value={fallback} readOnly onFocus={(event) => event.currentTarget.select()} />}
  </div>;
}
