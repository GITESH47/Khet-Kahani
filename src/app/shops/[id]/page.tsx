import { ViewImpression } from '@/components/view-impression';
import { MarketplaceGallery } from '@/components/marketplace-gallery';
import { galleryPhotos } from '@/lib/uploads/gallery';
import { ShopMap } from '@/components/shop-map';
import { EntityEngagement, ListingEngagement } from '@/components/entity-engagement';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShopContact } from '@/components/shop-contact';
import { asUuid, normalizedQuery } from '@/lib/mandi/model';
import { requestLocale } from '@/lib/request-locale';
import { shopMessages } from '@/lib/shops/messages';
import { directionsUrl, shopColumns, type Product, type Shop } from '@/lib/shops/model';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';

export default async function ShopDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }>;
}) {
  const id = asUuid((await params).id);
  if (!id || !getSupabaseConfig()) notFound();
  const query = normalizedQuery((await searchParams).q).toLowerCase();
  const locale = await requestLocale();
  const t = shopMessages[locale];
  const client = createSupabasePublicClient();
  const [{ data: row }, { data: owner }, { data: catalogue }] = await Promise.all([
    client.from('shops').select(shopColumns).eq('id', id).maybeSingle(),
    client.rpc('read_shop_owner', { shop: id }),
    client.from('shop_products').select('*').eq('shop_id', id).order('created_at', { ascending: false }),
  ]);
  const shop = row as Shop | null;
  if (!shop) notFound();
  const products = (catalogue ?? []) as Product[];
  const gallery = await galleryPhotos('product', products.map((item) => item.id));
  const matched = (product: Product) => Boolean(query && `${product.name} ${product.company} ${product.category}`.toLowerCase().includes(query));
  const sorted = [...products].sort((a, b) => Number(matched(b)) - Number(matched(a)));

  return (
    <section className="container section">
      <Link href="/shops" className="underline">{t.title}</Link>
      <div className="card my-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Image src={`/media/shop/${shop.id}`} alt={shop.name} width={640} height={420} className="aspect-video w-full rounded-lg object-cover" unoptimized />
        <div>
          <h1>{shop.name}</h1><ViewImpression kind="shop" id={id} />
          {shop.display_owner && typeof owner === 'string' && <p>{owner}</p>}
          <p>{[shop.address, shop.village, shop.tehsil, shop.district, shop.pin].filter(Boolean).join(' · ')}</p>
          {shop.hours && <p>{shop.hours}</p>}
          {shop.website_url && <p><a className="underline" href={shop.website_url} target="_blank" rel="noopener noreferrer">{t.website}</a></p>}
          <p className="mt-3">{shop.description}</p>
          <ShopContact locale={locale} phone={shop.contact_phone} name={shop.name} />
          <a className="button button-outline mt-3" href={directionsUrl(shop)} target="_blank" rel="noreferrer">{t.map}</a>
          {shop.latitude !== null && shop.longitude !== null && <ShopMap latitude={shop.latitude} longitude={shop.longitude} label={locale === 'hi' ? 'नक्शा दिखाएँ' : 'Show map'} />}
        </div>
      </div>
      <h2>{t.catalogue}</h2>
      <p className="muted">{t.disclaimer}</p>
      <div className="card-grid">{sorted.map((product) => (
        <article className="card" key={product.id}>
          <Image src={`/media/product/${product.id}`} alt={product.name} width={400} height={250} className="aspect-video w-full rounded-lg object-cover" unoptimized />
          <h3>{product.name}</h3>
          <p>{product.company} · {product.category} · {product.in_stock ? t.stock : t.sold}</p>
          <p>₹{product.price}{product.price_unit && `/${product.price_unit}`}{product.pack_size && ` · ${product.pack_size}`}</p>
          <p>{product.description}</p>
          <ShopContact locale={locale} phone={shop.contact_phone} name={shop.name} product={product.name} />
        <MarketplaceGallery photos={gallery.filter((image) => image.product_id === product.id)} label={product.name} />
<ListingEngagement kind="product" target={product.id} locale={locale} />
</article>
      ))}</div>
    <EntityEngagement kind="shop" target={id} locale={locale} />
</section>
  );
}
