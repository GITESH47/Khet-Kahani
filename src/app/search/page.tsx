import Link from 'next/link';
import { HomeSearch } from '@/components/home-search';
import { readMandis } from '@/lib/mandi/data';
import { mandiMessages } from '@/lib/mandi/messages';
import { mandiName, normalizedQuery } from '@/lib/mandi/model';
import { presentation } from '@/lib/presentation';
import { requestLocale } from '@/lib/request-locale';
import { seedMessages } from '@/lib/seeds/messages';
import type { FarmerResult } from '@/lib/seeds/model';
import { shopMessages } from '@/lib/shops/messages';
import type { ShopResult } from '@/lib/shops/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const locale = await requestLocale();
  const t = presentation[locale];
  const query = normalizedQuery((await searchParams).q);
  const client = getSupabaseConfig() && query ? createSupabasePublicClient() : null;
  const [mandis, seedResult, shopResult] = await Promise.all([
    client ? readMandis() : null,
    client?.rpc('search_seed_farmers', { query }),
    client?.rpc('search_shops', { query }),
  ]);
  const encoded = new URLSearchParams({ q: query });
  const matchingMandis = (mandis ?? []).filter((mandi) =>
    [mandi.name, mandi.hindi_name, mandi.english_name, mandi.district]
      .some((value) => value?.toLowerCase().includes(query.toLowerCase()))).slice(0, 6);
  const farmers = ((seedResult?.data ?? []) as FarmerResult[]).slice(0, 6);
  const shops = ((shopResult?.data ?? []) as ShopResult[]).slice(0, 6);
  const sections = [
    {
      title: mandiMessages[locale].title, href: `/mandi?${encoded}`,
      items: matchingMandis.map((m) => ({ id: m.id, name: mandiName(m, locale), place: m.district, href: `/mandi/${m.id}` })),
    },
    {
      title: seedMessages[locale].title, href: `/seeds?${encoded}`,
      items: farmers.map((f) => ({ id: f.farmer_id, name: f.full_name, place: f.district, href: `/seeds/${f.farmer_id}?${encoded}` })),
    },
    {
      title: shopMessages[locale].title, href: `/shops?${encoded}`,
      items: shops.map((s) => ({ id: s.id, name: s.name, place: s.district, href: `/shops/${s.id}?${encoded}` })),
    },
  ];
  return (
    <section className="container section">
      <h1>{t.result}</h1>
      <div className="my-4 max-w-2xl"><HomeSearch locale={locale} value={query} /></div>
      {query && !client && <p role="status">{t.unavailable}</p>}
      {query && <div className="card-grid">{sections.map((group) => (
        <section key={group.title} className="card">
          <h2><Link className="underline" href={group.href}>{group.title}</Link></h2>
          {client && !group.items.length && <p className="mt-3 muted">{t.noResult}</p>}
          <ul className="mt-3 grid gap-2">{group.items.map((item) => (
            <li key={item.id}><Link className="font-semibold text-forest underline" href={item.href}>{item.name}</Link><p className="muted">{item.place}</p></li>
          ))}</ul>
        </section>
      ))}</div>}
    </section>
  );
}
