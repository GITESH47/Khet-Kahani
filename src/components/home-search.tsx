'use client';

import { useId, useSyncExternalStore } from 'react';
import { Search } from 'lucide-react';
import { presentation } from '@/lib/presentation';
import type { Locale } from '@/lib/i18n';

const key = 'khet-kahani-recent-searches';
const change = 'khet-recent-searches';
const suggestions = {
  hi: ['सोयाबीन', 'गेहूँ', 'चना', 'मक्का', 'सरसों'],
  en: ['Soybean', 'Wheat', 'Gram', 'Maize', 'Mustard'],
};

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(change, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(change, callback);
  };
}

function currentSearches() {
  try { return localStorage.getItem(key) ?? '[]'; }
  catch { return '[]'; }
}

function parseSearches(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function HomeSearch({ locale, value }: { locale: Locale; value?: string }) {
  const t = presentation[locale];
  const id = useId();
  const recent = parseSearches(useSyncExternalStore(subscribe, currentSearches, () => '[]'));
  const options = [...new Set([...recent, ...suggestions[locale]])];

  return <form action="/search" className="home-search" onSubmit={(event) => {
    const query = String(new FormData(event.currentTarget).get('q') ?? '').trim().slice(0, 100);
    if (!query) return;
    try {
      localStorage.setItem(key, JSON.stringify([query, ...recent.filter((item) => item !== query)].slice(0, 5)));
      window.dispatchEvent(new Event(change));
    } catch { /* Browsers can disable local storage. */ }
  }}>
    <div className="flex min-w-0 flex-1 items-center gap-2 px-3">
      <Search size={20} aria-hidden="true" className="shrink-0 text-forest" />
      <input className="min-w-0 flex-1 py-2 text-ink" type="search" name="q" aria-label={t.search}
        placeholder={t.search} maxLength={100} defaultValue={value} list={id} required />
      <datalist id={id}>{options.map((item) => <option key={item} value={item} />)}</datalist>
    </div>
    <button className="button button-accent">{t.find}</button>
  </form>;
}
