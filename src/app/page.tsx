import { readContacts } from '@/lib/contacts/server';
import { ConnectSection } from '@/components/social-contact';
import { FounderTeam } from '@/components/founder-team';
import Image from 'next/image';
import Link from 'next/link';
import { Sprout, Store, ClipboardList } from 'lucide-react';
import { readBranding } from '@/lib/administration/branding';
import { authMessages } from '@/lib/auth/messages';
import { messages } from '@/lib/i18n';
import { readMandis, readRates } from '@/lib/mandi/data';
import { kolkataDate, mandiName } from '@/lib/mandi/model';
import { presentation } from '@/lib/presentation';
import { createSupabasePublicClient, getSupabaseConfig } from '@/lib/supabase/server';
import { requestLocale } from '@/lib/request-locale';

const crops = [
  { en: 'Soybean', hi: 'सोयाबीन' }, { en: 'Wheat', hi: 'गेहूँ' },
  { en: 'Gram', hi: 'चना' }, { en: 'Maize', hi: 'मक्का' },
  { en: 'Mustard', hi: 'सरसों' }, { en: 'Paddy', hi: 'धान' },
];

export default async function Home() {
  const [locale, contacts] = await Promise.all([requestLocale(), readContacts()]);
  const t = messages[locale];
  const content = presentation[locale];
  const auth = authMessages[locale];
  const client = getSupabaseConfig() ? createSupabasePublicClient() : null;
  const [branding, allMandis, recentSeeds, recentShops] = await Promise.all([
    readBranding(),
    readMandis(),
    client?.from('seed_listings').select('id,farmer_id,seed_name,district').eq('status', 'available').order('created_at', { ascending: false }).limit(3),
    client?.from('shops').select('id,name,district').order('name').limit(3),
  ]);
  const today = kolkataDate();
  const rates = await readRates((allMandis ?? []).slice(0, 24).map((mandi) => mandi.id), today);
  const districts = [...new Set((allMandis ?? []).map(({ district }) => district))].sort().slice(0, 15);
  const services = [
    { title: t.mandi, description: t.mandiText, href: '/mandi?today=1', Icon: ClipboardList, addHref: '', searchLabel: '', addLabel: '' },
    { title: t.seeds, description: t.seedText, href: '/seeds', Icon: Sprout, addHref: '/dashboard/seeds',
      searchLabel: locale === 'hi' ? 'बीज खोजें' : 'Find seeds', addLabel: locale === 'hi' ? 'किसान: बीज जोड़ें' : 'Farmer: add seeds' },
    { title: t.shops, description: t.shopText, href: '/shops', Icon: Store, addHref: '/dashboard/shop',
      searchLabel: locale === 'hi' ? 'दवाई खोजें' : 'Find medicines', addLabel: locale === 'hi' ? 'दुकानदार: दवाई जोड़ें' : 'Shopkeeper: add products' },
  ];

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="hero-tagline">{branding[`tagline_${locale}`] || t.tagline}</p>
            <h1>{t.headline}</h1>
            <p className="hero-intro">{t.intro}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {services.map(({ title, href, Icon }, index) => (
                <Link className={`button ${index === 0 ? 'button-accent' : 'button-outline'}`} href={href} key={href}>
                  <Icon size={19} aria-hidden="true" />{title}
                </Link>
              ))}
              <Link className="button button-quiet" href="#today-mandi">{locale === 'hi' ? 'आज के भाव तक जाएँ ↓' : 'Scroll to today’s rates ↓'}</Link>
            </div>
          </div>
          <figure className="hero-picture">
            <Image src="/images/indian-farm-field.jpg" alt={content.photo} width={1280} height={960} preload unoptimized className="h-full w-full object-cover" />
            <figcaption className="hero-credit">
              <a href="https://commons.wikimedia.org/wiki/File:Indian_Farm_land.jpg">{content.credit}</a>
              {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
            </figcaption>
          </figure>
        </div>
      </section>
      <section className="container section" aria-labelledby="services">
        <h2 id="services">{t.explore}</h2>
        <div className="card-grid">
          {services.map(({ title, description, Icon, href, addHref, searchLabel, addLabel }) => (
            <article className="card" key={title}>
              <span className="service-icon"><Icon size={25} aria-hidden="true" /></span>
              <h3><Link className="hover:underline" href={href}>{title}</Link></h3>
              <p className="muted">{description}</p>
              {addHref && <div className="mt-4 flex flex-wrap gap-2">
                <Link className="button button-accent" href={href}>{searchLabel}</Link>
                <Link className="button button-outline" href={addHref}>{addLabel}</Link>
              </div>}
            </article>
          ))}
        </div>
      </section>
      <section id="today-mandi" className="container section pt-0 mandi-home-section" aria-labelledby="today-mandi-title">
        <div className="section-heading-row"><div><p className="eyebrow">{locale === 'hi' ? 'आज की जानकारी' : 'Today at a glance'}</p><h2 id="today-mandi-title">{content.today}</h2></div><Link className="button button-outline" href="/mandi?today=1">{t.mandi}</Link></div>
        <div className="card-grid">
          {rates.slice(0, 3).map((rate) => {
            const mandi = allMandis?.find(({ id }) => id === rate.mandi_id);
            if (!mandi) return null;
            return <article className="card" key={rate.id}>
              <Image src={`/mandi/photo/${rate.id}`} alt="" width={400} height={250} unoptimized className="aspect-video w-full rounded-lg object-cover" />
              <Link className="mt-3 block font-bold underline" href={`/mandi/${mandi.id}?date=${rate.rate_date}`}>{mandiName(mandi, locale)}</Link>
              <p>{mandi.district} · {rate.rate_date}</p>
            </article>;
          })}
        </div>
        {!rates.length && <p className="muted">{content.update}</p>}
        <Link className="button button-accent mt-2" href="/mandi?today=1">{locale === 'hi' ? 'सभी मंडियों के आज के भाव' : 'Today’s rates for all mandis'}</Link>
      </section>
      <section className="border-y border-forest/10 bg-white">
        <div className="container section">
          <h2>{content.crops}</h2>
          <div className="my-4 flex flex-wrap gap-2">{crops.map((crop) => (
            <Link key={crop.en} href={`/seeds?${new URLSearchParams({ q: crop[locale] })}`} className="button button-outline">{crop[locale]}</Link>
          ))}</div>
          {districts.length > 0 && <>
            <h2>{content.districts}</h2>
            <div className="my-4 flex flex-wrap gap-2">{districts.map((district) => (
              <Link key={district} href={`/mandi?${new URLSearchParams({ district })}`} className="button button-outline">{district}</Link>
            ))}</div>
          </>}
        </div>
      </section>
      {(recentSeeds?.data?.length || recentShops?.data?.length) ? <section className="container section grid gap-5 md:grid-cols-2">
        {Boolean(recentSeeds?.data?.length) && <div className="card">
          <h2>{locale === 'hi' ? 'नए बीज' : 'Recently listed seeds'}</h2>
          <ul className="mt-3 grid gap-3">{recentSeeds?.data?.map((seed) => <li key={seed.id}>
            <Link className="font-semibold underline" href={`/seeds/${seed.farmer_id}#seed-${seed.id}`}>{seed.seed_name}</Link>
            <p className="muted">{seed.district}</p>
          </li>)}</ul>
        </div>}
        {Boolean(recentShops?.data?.length) && <div className="card">
          <h2>{t.shops}</h2>
          <ul className="mt-3 grid gap-3">{recentShops?.data?.map((shop) => <li key={shop.id}>
            <Link className="font-semibold underline" href={`/shops/${shop.id}`}>{shop.name}</Link>
            <p className="muted">{shop.district}</p>
          </li>)}</ul>
        </div>}
      </section> : null}
      <section className="container section">
        <h2>{content.team}</h2>
        <FounderTeam locale={locale} contacts={contacts} branding={branding} />
      </section>
      <section className="container section grid gap-5 md:grid-cols-2">
        <div className="card">
          <h2>{content.how}</h2>
          <ol className="mt-3 grid list-decimal gap-2 pl-6">
            {[content.first, content.second, content.third].map((item) => <li key={item}>{item}</li>)}
          </ol>
        </div>
        <div className="card">
          <h2>{content.join}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link className="button button-accent" href="/register/farmer">{auth.farmer}</Link>
            <Link className="button button-outline" href="/register/shopkeeper">{auth.shopkeeper}</Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link className="underline" href="/about">{t.about}</Link>

          </div>
        </div>
      </section>
      <ConnectSection contacts={contacts} locale={locale} />
    </>
  );
}

