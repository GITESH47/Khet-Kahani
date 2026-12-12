import { ViewImpression } from '@/components/view-impression';
import { MarketplaceGallery } from '@/components/marketplace-gallery';
import { galleryPhotos } from '@/lib/uploads/gallery';
import { EntityEngagement, ListingEngagement } from '@/components/entity-engagement';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asUuid, normalizedQuery } from '@/lib/mandi/model';
import { requestLocale } from '@/lib/request-locale';
import { seedMessages } from '@/lib/seeds/messages';
import { matchSeed, publicContact, type Farmer, type Seed } from '@/lib/seeds/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export default async function FarmerPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const id = asUuid((await params).id);
  if (!id || !getSupabaseConfig()) notFound();
  const { q, status } = await searchParams;
  const query = normalizedQuery(q);
  const locale = await requestLocale();
  const t = seedMessages[locale];
  const client = createSupabasePublicClient();
  const [{ data: profile }, { data: rows }, { data: aliasRows }] = await Promise.all([
    client.from('farmer_profiles').select('*').eq('id', id).maybeSingle(),
    client.from('seed_listings').select('*').eq('farmer_id', id).in('status', ['available','sold_out']).order('created_at', { ascending: false }),
    client.from('crop_aliases').select('alias,crop'),
  ]);
  const farmer = profile as Farmer | null;
  if (!farmer) notFound();
  const phone = farmer.contact_consent ? farmer.contact_phone : null;
  const contact = publicContact(phone, t.inquiry);
  const aliases = Object.fromEntries((aliasRows ?? []).map(({ alias, crop }) => [alias, crop]));
  const seeds = (rows ?? []) as Seed[];
  const gallery = await galleryPhotos('seed', seeds.map((item) => item.id));
  const prioritized = seeds.filter((seed) => matchSeed(seed, query, aliases) && seed.status === (status === 'sold_out' ? 'sold_out' : 'available'));
  const other = seeds.filter((seed) => !prioritized.includes(seed));

  return (
    <section className="container section">
      <Link href="/seeds" className="underline">{t.title}</Link>
      <header className="card my-4">
        {farmer.photo_path && <Image src={`/media/farmer/${id}`} alt="" width={112} height={112} unoptimized className="mb-3 h-28 w-28 rounded-full object-cover" />}
        <h1>{farmer.full_name}</h1><ViewImpression kind="farmer" id={id} />
        <p>{farmer.village} · {farmer.tehsil} · {farmer.district}</p>
        {contact && <div className="mt-3 flex flex-wrap items-center gap-3">
          <bdi>{phone}</bdi><a className="button button-outline" href={contact.call}>{t.call}</a>
          <a className="button button-outline" href={contact.whatsapp}>{t.whatsapp}</a>
        </div>}
      </header>
      {[[t.matching, prioritized], [t.other, other]].map(([title, items]) => (
        Array.isArray(items) && items.length > 0 && <section className="my-6" key={title as string}>
          <h2>{title as string}</h2>
          <div className="card-grid">
            {items.map((seed: Seed) => {
              const listingContact = publicContact(phone, `${t.inquiry} ${seed.seed_name}`);
              return (
                <article id={`seed-${seed.id}`} className="card" key={seed.id}>
                  <Image src={`/media/seed/${seed.id}`} alt={seed.seed_name} width={400} height={250} unoptimized className="aspect-video w-full rounded-lg object-cover" />
                  <h3>{seed.seed_name}</h3><ViewImpression kind="seed" id={seed.id} />
                  <p>{seed.crop} · {seed.variety} · {t[seed.status]}</p>
                  <p>₹{seed.price}/{t[seed.price_unit]} · {seed.quantity} {t[seed.quantity_unit]}</p>
                  <p>{seed.description}</p>
                  <p>{seed.village} · {seed.tehsil} · {seed.district}</p>
                  {listingContact && <a className="button button-outline mt-3" href={listingContact.whatsapp}>{t.whatsapp}</a>}
                <MarketplaceGallery photos={gallery.filter((image) => image.seed_id === seed.id)} label={seed.seed_name} />
<ListingEngagement kind="seed" target={seed.id} locale={locale} />
</article>
              );
            })}
          </div>
        </section>
      ))}
    <EntityEngagement kind="farmer" target={id} locale={locale} />
</section>
  );
}
