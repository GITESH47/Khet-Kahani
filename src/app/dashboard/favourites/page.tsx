import Link from 'next/link';
import { FavouriteButton } from '@/components/engagement-controls';
import { requireAccount } from '@/lib/auth/session';
import { engagementMessages } from '@/lib/engagement/messages';
import { requestLocale } from '@/lib/request-locale';

type Entry = {
  id: string;
  farmer_profiles: { id: string; full_name: string } | null;
  seed_listings: { id: string; seed_name: string; farmer_id: string } | null;
  shops: { id: string; name: string } | null;
};

export default async function FavouritesPage() {
  const { client, user } = await requireAccount();
  const locale = await requestLocale();
  const t = engagementMessages[locale];
  const { data } = await client.from('favourites')
    .select('id,farmer_profiles(id,full_name),seed_listings(id,seed_name,farmer_id),shops(id,name)')
    .eq('user_id', user.id).order('created_at', { ascending: false });
  const rows = (data ?? []) as unknown as Entry[];
  const items = rows.flatMap<{ id: string; kind: 'farmer' | 'seed' | 'shop'; name: string; url: string }>((row) => {
    if (row.farmer_profiles) return [{ id: row.farmer_profiles.id, kind: 'farmer' as const, name: row.farmer_profiles.full_name, url: `/seeds/${row.farmer_profiles.id}` }];
    if (row.seed_listings) return [{ id: row.seed_listings.id, kind: 'seed' as const, name: row.seed_listings.seed_name, url: `/seeds/${row.seed_listings.farmer_id}#seed-${row.seed_listings.id}` }];
    if (row.shops) return [{ id: row.shops.id, kind: 'shop' as const, name: row.shops.name, url: `/shops/${row.shops.id}` }];
    return [];
  });

  return (
    <section className="container section">
      <h1>{t.favourites}</h1>
      {!items.length && <p>{t.empty}</p>}
      <ul className="card-grid">{items.map((item) => <li key={`${item.kind}:${item.id}`} className="card">
        <Link className="mb-3 block font-bold underline" href={item.url}>{item.name}</Link>
        <FavouriteButton kind={item.kind} target={item.id} saved locale={locale} />
      </li>)}</ul>
    </section>
  );
}
