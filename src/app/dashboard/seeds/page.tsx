import { GalleryEditor } from '@/components/gallery-editor';
import Link from 'next/link';
import { FarmerForm, SeedForm } from '@/components/seed-admin';
import { requireAccount } from '@/lib/auth/session';
import { authMessages } from '@/lib/auth/messages';
import { requestLocale } from '@/lib/request-locale';
import { seedMessages } from '@/lib/seeds/messages';
import type { Farmer, Seed } from '@/lib/seeds/model';

export default async function FarmerDashboard({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const { client, user } = await requireAccount('farmer');
  const params = await searchParams;
  const locale = await requestLocale();
  const t = seedMessages[locale];
  const auth = authMessages[locale];
  const [{ data: profile }, { data: rows }] = await Promise.all([
    client.from('farmer_profiles').select('*').eq('id', user.id).maybeSingle(),
    client.from('seed_listings').select('*').eq('farmer_id', user.id).order('created_at', { ascending: false }),
  ]);
  const farmer = profile as Farmer | null;
  const seeds = (rows ?? []) as Seed[];
  const { data: impressions } = await client.from('marketplace_views').select('farmer_id,seed_id,impressions').eq('owner_id', user.id);
  const views = new Map((impressions ?? []).map((row) => [row.seed_id ?? row.farmer_id, Number(row.impressions)]));
  const viewLabel = locale === 'hi' ? 'बार देखा गया' : 'views';
  const { data: gallery } = await client.from('marketplace_photos').select('id,seed_id,product_id').eq('owner_id', user.id);

  return (
    <section className="container section grid gap-5 workspace-page">
      <header className="workspace-heading">
        <p className="eyebrow">{locale === 'hi' ? 'किसान कार्यक्षेत्र' : 'Farmer workspace'}</p>
        <h1>{t.manage}</h1>
        <p className="muted">{locale === 'hi' ? 'अपनी प्रोफ़ाइल सँभालें और बीज की सूची सीधे यहाँ से जोड़ें।' : 'Manage your profile and add seed listings directly from here.'}</p>
        <nav className="mt-3 flex flex-wrap gap-3" aria-label={locale === 'hi' ? 'बीज नियंत्रण' : 'Seed controls'}>
          <Link className="button button-accent" href={farmer ? '#add-seed' : '#farmer-profile'}>{farmer ? t.addLink : t.profileLink}</Link>
          <Link className="button button-outline" href="/seeds">{t.browseLink}</Link>
        </nav>
      </header>
      {params.login === '1' && <p role="status" className="status-note">{auth.loginSuccess}</p>}
      {farmer ? (
        <>
          <div className="workspace-toolbar">
            <div>
              <h2>{farmer.full_name}</h2>
              <p className="muted">{farmer.village}, {farmer.tehsil}, {farmer.district}</p>
            </div>
            <Link className="button button-outline" href={`/seeds/${farmer.id}`}>{t.view}</Link>
          </div>
          <div className="workspace-metrics">
            <article className="card"><span>{locale === 'hi' ? 'कुल सूची' : 'Total listings'}</span><strong>{seeds.length}</strong></article>
            <article className="card"><span>{t.available}</span><strong>{seeds.filter((seed) => seed.status === 'available').length}</strong></article>
            <article className="card"><span>{viewLabel}</span><strong>{views.get(farmer.id) ?? 0}</strong></article>
          </div>
          <details className="card profile-details">
            <summary className="cursor-pointer font-bold">{locale === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit farmer profile'}</summary>
            <div className="mt-4"><FarmerForm locale={locale} profile={farmer} /></div>
          </details>
          <section id="add-seed" className="card listing-create">
            <div className="listing-heading">
              <span className="listing-step">01</span>
              <div>
                <h2>{t.add}</h2>
                <p className="muted">{locale === 'hi' ? 'बीज की तस्वीर, कीमत और उपलब्ध मात्रा भरें। सहेजने के बाद यह बीज बाज़ार में दिखाई देगा।' : 'Add a photo, price, and quantity. The seed appears in Beej Bazaar after saving.'}</p>
              </div>
            </div>
            <SeedForm locale={locale} profile={farmer} />
          </section>
          {seeds.length > 0 && <div className="listing-stack">
            <h2>{locale === 'hi' ? 'आपकी बीज सूचियाँ' : 'Your seed listings'}</h2>
            {seeds.map((seed) => <details className="card" key={seed.id}>
              <summary className="cursor-pointer font-bold">{seed.seed_name} · {t[seed.status]} · {views.get(seed.id) ?? 0} {viewLabel}</summary>
              <div className="mt-4"><SeedForm locale={locale} profile={farmer} seed={seed} /><GalleryEditor kind="seed" id={seed.id} locale={locale} photos={(gallery ?? []).filter((image) => image.seed_id === seed.id)} /></div>
            </details>)}
          </div>}
        </>
      ) : (
        <>
          <p role="status" className="status-note">{t.profileFirst}</p>
          <div id="farmer-profile"><FarmerForm locale={locale} profile={farmer} /></div>
        </>
      )}
    </section>
  );
}
