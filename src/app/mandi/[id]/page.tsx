import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { CopyMandiLink, MandiPhoto, ShareMandi } from '@/components/mandi-photo';
import { requestLocale } from '@/lib/request-locale';
import { readMandis, readRates } from '@/lib/mandi/data';
import { mandiMessages } from '@/lib/mandi/messages';
import { asUuid, kolkataDate, mandiName, parseDate } from '@/lib/mandi/model';

export default async function MandiDetail({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const id = asUuid((await params).id);
  if (!id) notFound();
  const locale = await requestLocale();
  const all = await readMandis();
  const mandi = all?.find((item) => item.id === id);
  if (!mandi) notFound();
  const rows = await readRates([id]);
  const date = parseDate((await searchParams).date);
  const selected = date ? rows.find((row) => row.rate_date === date) : rows[0];
  const position = selected ? rows.indexOf(selected) : -1;
  const t = mandiMessages[locale];

  return (
    <section className="container section">
      <Link className="underline" href="/mandi">{t.title}</Link>
      <h1 className="mt-3">{mandiName(mandi, locale)}</h1>
      <p>{mandi.district}{mandi.address && ` · ${mandi.address}`}</p>
      {rows[0]?.rate_date !== kolkataDate() && <p className="muted">{t.missingToday}</p>}
      {selected ? (
        <div className="card my-5">
          <h2>{selected.rate_date}</h2>
          <Image src={`/mandi/photo/${selected.id}`} alt={t.photo} width={1000} height={700} unoptimized className="my-3 h-auto max-h-[70vh] w-full object-contain" />
          <div className="flex flex-wrap gap-2">
            <MandiPhoto src={`/mandi/photo/${selected.id}`} locale={locale} />
            <a className="button button-outline" href={`/mandi/photo/${selected.id}?download=1`}>{t.download}</a>
            <CopyMandiLink path={`/mandi/${id}?date=${selected.rate_date}`} locale={locale} />
            <ShareMandi path={`/mandi/${id}?date=${selected.rate_date}`} locale={locale} />
          </div>
        </div>
      ) : <p>{t.empty}</p>}
      <h2>{t.history}</h2>
      <div className="my-3 flex flex-wrap gap-2">
        {position > 0 && <Link className="button button-outline" href={`?date=${rows[position - 1].rate_date}`}>{t.next}</Link>}
        {position >= 0 && rows[position + 1] && <Link className="button button-outline" href={`?date=${rows[position + 1].rate_date}`}>{t.previous}</Link>}
      </div>
      <ul className="flex flex-wrap gap-2">{rows.map((row) => (
        <li key={row.id}><Link className="button button-outline" href={`?date=${row.rate_date}`} aria-current={row.id === selected?.id ? 'page' : undefined}>{row.rate_date}</Link></li>
      ))}</ul>
    </section>
  );
}
