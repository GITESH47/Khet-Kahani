import Image from 'next/image';
import { messages } from '@/lib/i18n';
import { requestLocale } from '@/lib/request-locale';

export default async function About() {
  const t = messages[await requestLocale()];
  const founders = [
    { name: 'GITESH MANGULLE', role: t.founder, photo: '/branding/founder.jpeg' },
    { name: 'RITESH MANGULLE', role: t.cofounder, photo: '/branding/co-founder.jpeg' },
  ];

  return (
    <section className="container section">
      <h1>{t.about}</h1>
      <p className="measure muted">{t.mission}</p>
      <div className="card-grid founder-grid">
        {founders.map(({ name, role, photo }) => (
          <article className="card founder" key={name}>
            <Image src={photo} alt="" width={128} height={128} unoptimized />
            <h2 lang="en">{name}</h2>
            <p className="muted">{role}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

