import { ratingSummaries } from '@/lib/engagement/ratings';
import { engagementMessages } from '@/lib/engagement/messages';
import { DistrictField } from '@/components/district-field';
import Image from 'next/image';
import Link from 'next/link';
import { ShopContact } from '@/components/shop-contact';
import { normalizedQuery } from '@/lib/mandi/model';
import { requestLocale } from '@/lib/request-locale';
import { seedMessages } from '@/lib/seeds/messages';
import { shopMessages } from '@/lib/shops/messages';
import type { ShopResult } from '@/lib/shops/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export default async function ShopsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = await requestLocale();
  const t = shopMessages[locale];
  const shared = seedMessages[locale];
  const params = await searchParams;
  const filters = {
    q: normalizedQuery(params.q), district: normalizedQuery(params.district), tehsil: normalizedQuery(params.tehsil),
  };
  const page = typeof params.page === 'string' && /^\d{1,5}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const client = getSupabaseConfig() ? createSupabasePublicClient() : null;
  const result = await client?.rpc('search_shops', {
    query: filters.q, district_filter: filters.district, tehsil_filter: filters.tehsil, village_filter: '', page_number: page,
  });
  const matches = (result?.data ?? []) as ShopResult[];
  const ratings = await ratingSummaries('shop', matches.slice(0, 20).map((item) => item.id));
  const pagination = new URLSearchParams(filters);
  return (
    <section className="container section">
      <div className="section-heading-row"><div><p className="eyebrow">{locale === 'hi' ? 'दुकानें खोजें' : 'Search and browse'}</p><h1>{t.title}</h1></div>
        <Link className="button button-accent" href="/dashboard/shop#add-product">{t.listLink}</Link>
      </div>
      <form action="/shops" className="card mt-5 grid gap-3 md:grid-cols-3">
        <label className="grid gap-1 md:col-span-2">{t.search}<input className="field" name="q" maxLength={100} defaultValue={filters.q} /></label>
        <DistrictField locale={locale} label={shared.district} value={filters.district} />
        <details className="rounded-xl border border-forest/15 p-3 md:col-span-3">
          <summary className="cursor-pointer font-semibold">{t.searchByTehsil}</summary>
          <label className="mt-3 grid gap-1 md:max-w-sm">{shared.tehsil}<input className="field" name="tehsil" maxLength={100} defaultValue={filters.tehsil} /></label>
        </details>
        <div className="flex gap-2"><button className="button button-accent">{shared.searchButton}</button><Link className="button button-outline" href="/shops">{locale === 'hi' ? 'साफ़ करें' : 'Clear'}</Link></div>
        <p className="field-hint md:col-span-3">{t.searchHelp}</p>
      </form>
      {(!result || result.error) ? <p role="status">{t.unavailable}</p> : matches.length === 0 && <p role="status">{t.empty}</p>}
      <div className="card-grid">{matches.slice(0, 20).map((shop) => (
        <article className="card" key={shop.id}>
          <Image src={'/media/shop/' + shop.id} alt={shop.name} width={640} height={420} className="aspect-[4/3] w-full rounded-lg object-cover" unoptimized />
          <h2 className="mt-3">{shop.name}</h2>
          {shop.product_name && <div className="mt-3 border-t border-forest/10 pt-3"><p className="eyebrow">{t.resultProduct}</p><h3>{shop.product_name}</h3><p>{shop.product_company} · {shop.product_category}</p><p className="text-lg font-bold">₹{Number(shop.product_price).toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')}{shop.product_price_unit && `/${shop.product_price_unit}`}</p>{shop.product_pack_size && <p>{shop.product_pack_size}</p>}{shop.product_in_stock === false && <p>{t.sold}</p>}</div>}
          {ratings.has(shop.id) && <p className="muted">★ {ratings.get(shop.id)?.average}/5 · {ratings.get(shop.id)?.count} {engagementMessages[locale].count}</p>}
          <p>{shop.address} · {shop.tehsil ? `${shop.tehsil} · ` : ''}{shop.district}</p>
          {shop.hours && <p>{shop.hours}</p>}
          {shop.website_url && <a className="underline" href={shop.website_url} target="_blank" rel="noopener noreferrer">{t.website}</a>}
          {shop.distance_km != null && <p>{new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 1 }).format(shop.distance_km)} {locale === 'hi' ? 'किमी दूर (लगभग)' : 'km away (approx.)'}</p>}
          <p>{filters.q ? `${shop.matching_count} ${t.matches}` : `${t.catalogue} · ${shop.product_count}`}</p>
          <ShopContact locale={locale} phone={shop.contact_phone} name={shop.name} />
          <Link className="button button-accent mt-3" href={`/shops/${shop.id}?${new URLSearchParams({ q: filters.q })}`}>{t.view}</Link>
        </article>
      ))}</div>
      <div className="mt-4 flex gap-3">
        {page > 1 && <Link className="button button-outline" href={`/shops?${pagination}&page=${page - 1}`} rel="prev">{shared.prev}</Link>}
        {matches.length > 20 && <Link className="button button-outline" href={`/shops?${pagination}&page=${page + 1}`} rel="next">{shared.next}</Link>}
      </div>
      <p className="muted">{t.disclaimer}</p>
    </section>
  );
}
