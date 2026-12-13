import { MandiFilters } from '@/components/mandi-filters';
import Link from 'next/link';
import Image from 'next/image';
import { requestLocale } from '@/lib/request-locale';
import { readMandis, readRates } from '@/lib/mandi/data';
import { mandiMessages } from '@/lib/mandi/messages';
import { asUuid, kolkataDate, parseDate, mandiName, normalizedQuery } from '@/lib/mandi/model';
import { ShareMandi } from '@/components/mandi-photo';

export default async function MandiPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const locale = await requestLocale();
  const t = mandiMessages[locale];
  const search = normalizedQuery(params.q);
  const district = normalizedQuery(params.district);
  const selectedMandi = asUuid(params.mandi) ?? '';
  const date = params.today === '1' ? kolkataDate() : parseDate(params.date) ?? undefined;
  const all = await readMandis();
  const filtered = (all ?? []).filter((mandi) =>
    (!district || mandi.district === district)
    && (!selectedMandi || mandi.id === selectedMandi)
    && (!search || [mandi.name, mandi.hindi_name, mandi.english_name].some((name) => name?.normalize('NFKC').toLowerCase().includes(search.toLowerCase()))));
  const page = typeof params.page === 'string' && /^\d{1,6}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const visible = filtered.slice((page - 1) * 20, page * 20);
  const rates = await readRates(visible.map((mandi) => mandi.id), date);
  const pagination = new URLSearchParams({ q: search, mandi: selectedMandi, district, date: date ?? '' });

  return (
    <section className="container section">
      <h1>{t.title}</h1>
      <div className="my-4 flex flex-wrap gap-3">
        <Link className="button button-outline" href="/mandi?today=1">{t.today}</Link>
        <Link className="button button-outline" href="/mandi">{t.latest}</Link>
      </div>
      <MandiFilters key={pagination.toString()} search={search} district={district} selectedMandi={selectedMandi} date={date}
        today={kolkataDate()} districts={[...new Set((all ?? []).map((mandi) => mandi.district))].sort()}
        mandis={(all ?? []).map((mandi) => ({ id: mandi.id, label: mandiName(mandi, locale) }))} labels={t} />
      {!all && <p role="status">{t.unavailable}</p>}
      {all && !rates.length && <p role="status">{t.empty}</p>}
      <div className="card-grid">
        {visible.map((mandi) => {
          const row = rates.find((item) => item.mandi_id === mandi.id);
          if (!row && date) return null;
          const path = `/mandi/${mandi.id}${row ? `?date=${row.rate_date}` : ''}`;
          return (
            <article key={mandi.id} className="card">
              {row && <Image src={`/mandi/photo/${row.id}`} alt={t.photo} width={400} height={250} unoptimized className="aspect-video w-full rounded-lg object-cover" />}
              <h2 className="mt-4">{mandiName(mandi, locale)}</h2>
              <p>{mandi.district}</p>
              {row && <p><time dateTime={row.rate_date}>{row.rate_date}</time></p>}
              {row && <p>{t.updated} <time dateTime={row.updated_at}>{new Date(row.updated_at).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })}</time></p>}
              {row?.rate_date !== kolkataDate() && <p className="muted">{t.missingToday}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="button button-accent" href={path}>{t.details}</Link>
                {row && <ShareMandi path={path} locale={locale} />}
              </div>
            </article>
          );
        })}
      </div>
      <div className="mt-4 flex gap-3">
        {page > 1 && <Link className="button button-outline" href={`/mandi?${pagination}&page=${page - 1}`} rel="prev">〈 {locale === 'hi' ? 'पिछला पेज' : 'Previous page'}</Link>}
        {page * 20 < filtered.length && <Link className="button button-outline" href={`/mandi?${pagination}&page=${page + 1}`} rel="next">{locale === 'hi' ? 'अगला पेज' : 'Next page'} 〉</Link>}
      </div>
    </section>
  );
}
