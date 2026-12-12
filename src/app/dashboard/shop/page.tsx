import { GalleryEditor } from '@/components/gallery-editor';
import Link from 'next/link';
import { ProductForm, ShopForm } from '@/components/shop-admin';
import Image from 'next/image';
import { requireAccount } from '@/lib/auth/session';
import { authMessages } from '@/lib/auth/messages';
import { requestLocale } from '@/lib/request-locale';
import { shopMessages } from '@/lib/shops/messages';
import { shopColumns, type Product, type Shop } from '@/lib/shops/model';

export default async function ShopDashboard({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const { client, user, mobile } = await requireAccount('shopkeeper');
  const params = await searchParams;
  const locale = await requestLocale();
  const t = shopMessages[locale];
  const auth = authMessages[locale];
  const [{ data: profile }, { data: list }] = await Promise.all([
    client.from('shops').select(shopColumns).eq('id', user.id).maybeSingle(),
    client.from('shop_products').select('*').eq('shop_id', user.id).order('created_at', { ascending: false }),
  ]);
  const shop = profile as Shop | null;
  const { data: view } = await client.from('marketplace_views').select('impressions').eq('shop_id', user.id).maybeSingle();
  const products = (list ?? []) as Product[];
  const { data: gallery } = await client.from('marketplace_photos').select('id,seed_id,product_id').eq('owner_id', user.id);
  return (
    <section className="container section grid gap-5 workspace-page">
      <header className="workspace-heading">
        <p className="eyebrow">{locale === 'hi' ? 'दुकानदार कार्यक्षेत्र' : 'Shopkeeper workspace'}</p>
        <h1>{t.manage}</h1>
        <p className="muted">{locale === 'hi' ? 'दुकान की जानकारी और कृषि दवाई, खाद, बीज या अन्य उत्पाद यहाँ से जोड़ें।' : 'Manage your shop and list agricultural medicines, fertilizer, seeds, and other products here.'}</p>
        <nav className="mt-3 flex flex-wrap gap-3" aria-label={locale === 'hi' ? 'दुकान नियंत्रण' : 'Shop controls'}>
          <Link className="button button-accent" href={shop ? '#add-product' : '#shop-profile'}>{shop ? t.addLink : t.profileLink}</Link>
          <Link className="button button-outline" href="/shops">{t.browseLink}</Link>
        </nav>
      </header>
      {params.login === '1' && <p role="status" className="status-note">{auth.loginSuccess}</p>}
      {shop ? (
        <>
          <div className="workspace-toolbar">
            <div className="flex min-w-0 items-center gap-4">
              <Image src={'/media/shop/' + shop.id} alt={shop.name} width={160} height={120} unoptimized className="h-20 w-28 shrink-0 rounded-lg object-cover" />
              <div><h2>{shop.name}</h2><p className="muted">{shop.village}, {shop.tehsil}, {shop.district}</p></div>
            </div>
            <Link className="button button-outline" href={`/shops/${shop.id}`}>{t.view}</Link>
          </div>
          <div className="workspace-metrics">
            <article className="card"><span>{t.catalogue}</span><strong>{products.length}</strong></article>
            <article className="card"><span>{t.stock}</span><strong>{products.filter((product) => product.in_stock).length}</strong></article>
            <article className="card"><span>{locale === 'hi' ? 'दुकान के दृश्य' : 'Storefront views'}</span><strong>{Number(view?.impressions ?? 0)}</strong></article>
          </div>
          <details className="card profile-details">
            <summary className="cursor-pointer font-bold">{locale === 'hi' ? 'दुकान की जानकारी संपादित करें' : 'Edit shop details'}</summary>
            <div className="mt-4"><ShopForm locale={locale} shop={shop} mobile={mobile} /></div>
          </details>
          <section id="add-product" className="card listing-create">
            <div className="listing-heading">
              <span className="listing-step">01</span>
              <div>
                <h2>{t.add}</h2>
                <p className="muted">{locale === 'hi' ? 'उत्पाद की तस्वीर, कीमत, कंपनी और श्रेणी भरें। सहेजने के बाद यह दुकान की सूची में दिखेगा।' : 'Add a photo, price, company, and category. The product appears in your shop catalogue after saving.'}</p>
              </div>
            </div>
            <ProductForm locale={locale} />
          </section>
          {products.length > 0 && <div className="listing-stack">
            <h2>{locale === 'hi' ? 'आपके उत्पाद' : 'Your products'}</h2>
            {products.map((product) => <details className="card" key={product.id}>
              <summary className="flex cursor-pointer items-center gap-3 font-bold"><Image src={'/media/product/' + product.id} alt={product.name} width={120} height={80} unoptimized className="h-14 w-20 rounded-md object-cover" /><span>{product.name} · {product.in_stock ? t.stock : t.sold}</span></summary>
              <div className="mt-4"><ProductForm locale={locale} product={product} /><GalleryEditor kind="product" id={product.id} locale={locale} photos={(gallery ?? []).filter((image) => image.product_id === product.id)} /></div>
            </details>)}
          </div>}
        </>
      ) : (
        <>
          <p role="status" className="status-note">{t.createFirst}</p>
          <div id="shop-profile"><ShopForm locale={locale} shop={shop} mobile={mobile} /></div>
        </>
      )}
    </section>
  );
}
