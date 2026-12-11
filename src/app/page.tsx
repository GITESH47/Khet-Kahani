import { Sprout, Store, ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { messages } from '@/lib/i18n';
import { requestLocale } from '@/lib/request-locale';

export default async function Home() {
  const t = messages[await requestLocale()];
  const services = [
    { title: t.mandi, description: t.mandiText, Icon: ClipboardList },
    { title: t.seeds, description: t.seedText, Icon: Sprout },
    { title: t.shops, description: t.shopText, Icon: Store },
  ];

  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="hero-tagline">{t.tagline}</p>
          <h1>{t.headline}</h1>
          <p className="hero-intro">{t.intro}</p>
          <Link className="button button-accent" href="/about">{t.about}</Link>
        </div>
      </section>
      <section className="container section" aria-labelledby="services">
        <h2 id="services">{t.explore}</h2>
        <p className="muted">{t.status}</p>
        <div className="card-grid">
          {services.map(({ title, description, Icon }) => (
            <article className="card" key={title}>
              <span className="service-icon"><Icon size={25} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p className="muted">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

