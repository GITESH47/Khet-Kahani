import { ratingSummaries } from '@/lib/engagement/ratings';
import { engagementMessages } from '@/lib/engagement/messages';
import { DistrictField } from '@/components/district-field';
import Image from 'next/image';
import Link from 'next/link';
import { normalizedQuery } from '@/lib/mandi/model';
import { requestLocale } from '@/lib/request-locale';
import { seedMessages } from '@/lib/seeds/messages';
import { publicContact, type SeedSearchResult } from '@/lib/seeds/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export default async function SeedsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = await requestLocale();
  const t = seedMessages[locale];
  const params = await searchParams;
  const filters = {
    crop: normalizedQuery(params.crop), variety: normalizedQuery(params.variety), district: normalizedQuery(params.district),
  };
  const page = typeof params.page === 'string' && /^\d{1,5}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const client = getSupabaseConfig() ? createSupabasePublicClient() : null;
  const result = await client?.rpc('search_seed_listings', {
    crop_filter: filters.crop, variety_filter: filters.variety, district_filter: filters.district, page_number: page,
  });
  const matches = (result?.data ?? []) as SeedSearchResult[];
  const ratings = await ratingSummaries('farmer', [...new Set(matches.slice(0, 20).map((item) => item.farmer_id))]);
  const pagination = new URLSearchParams(filters);

  return (
    <section className="container section">
      <div className="section-heading-row"><div><p className="eyebrow">{locale === 'hi' ? 'बीज खोजें' : 'Search and browse'}</p><h1>{t.title}</h1></div>
        <Link className="button button-accent" href="/dashboard/seeds#add-seed">{t.listLink}</Link>
      </div>
      <form action="/seeds" className="card mt-5 grid gap-3 md:grid-cols-4">
        <label className="grid gap-1">{t.crop}<input className="field" name="crop" maxLength={100} defaultValue={filters.crop} /></label>
        <label className="grid gap-1">{t.variety}<input className="field" name="variety" maxLength={120} defaultValue={filters.variety} /></label>
        <DistrictField locale={locale} label={t.district} value={filters.district} />
        <div className="flex items-end gap-2"><button className="button button-accent">{t.searchButton}</button>
          <Link className="button button-outline" href="/seeds">{locale === 'hi' ? 'साफ़ करें' : 'Clear'}</Link></div>
        <p className="field-hint md:col-span-4">{locale === 'hi' ? 'फसल या किस्म लिखें और चाहें तो अपना जिला चुनें।' : 'Enter a crop or variety, then choose your district if you like.'}</p>
      </form>
      {(!result || result.error) ? <p role="status">{t.unavailable}</p> : matches.length === 0 && <p role="status">{t.noResults}</p>}
      <div className="card-grid">
        {matches.slice(0, 20).map((seed, index) => {
          const contact = publicContact(seed.contact_phone, `${t.inquiry} ${seed.crop} ${seed.variety}`);
          return <article className="card" key={seed.seed_id}>
            <Image src={`/media/seed/${seed.seed_id}`} alt={`${seed.crop} ${seed.variety}`} width={640} height={420} loading={index === 0 ? 'eager' : 'lazy'} unoptimized className="mb-3 aspect-[4/3] w-full rounded-lg object-cover" />
            <h2>{seed.crop} · {seed.variety}</h2>
            {ratings.has(seed.farmer_id) && <p className="muted">★ {ratings.get(seed.farmer_id)?.average}/5 · {ratings.get(seed.farmer_id)?.count} {engagementMessages[locale].count}</p>}
            <p className="mt-2 text-lg font-bold">₹{Number(seed.price).toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')}/{t[seed.price_unit]}</p>
            <p>{locale === 'hi' ? 'उपलब्ध मात्रा' : 'Available'}: {Number(seed.quantity).toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')} {t[seed.quantity_unit]}</p>
            <p className="muted">{seed.village} · {seed.tehsil} · {seed.district}</p>
            <p>{locale === 'hi' ? 'किसान' : 'Farmer'}: <strong>{seed.farmer_name}</strong></p>
            <div className="mt-3 flex flex-wrap gap-2">
              {contact && <><bdi className="self-center">{seed.contact_phone}</bdi><a className="button button-outline" href={contact.call}>{t.call}</a><a className="button button-outline" href={contact.whatsapp}>{t.whatsapp}</a></>}
              {!contact && <span className="field-hint">{locale === 'hi' ? 'किसान ने नंबर सार्वजनिक नहीं किया है।' : 'The farmer has not shared a phone number.'}</span>}
              <Link href={`/seeds/${seed.farmer_id}#seed-${seed.seed_id}`} className="button button-accent">{t.view}</Link>
            </div>
          </article>
        })}
      </div>
      <div className="mt-4 flex gap-3">
        {page > 1 && <Link className="button button-outline" href={`/seeds?${pagination}&page=${page - 1}`} rel="prev">{t.prev}</Link>}
        {matches.length > 20 && <Link className="button button-outline" href={`/seeds?${pagination}&page=${page + 1}`} rel="next">{t.next}</Link>}
      </div>
    </section>
  );
}
