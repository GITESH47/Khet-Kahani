import { PersonalContact } from './social-contact';
import type { Contacts } from '@/lib/contacts/model';
import Image from 'next/image';
import type { BrandingField } from '@/lib/administration/branding';
import { messages, type Locale } from '@/lib/i18n';

export function FounderTeam({ locale, branding, contacts }: {
  locale: Locale;
  contacts: Contacts;
  branding: Partial<Record<BrandingField, string | null>>;
}) {
  const t = messages[locale];
  const members = [
    { name: 'GITESH MANGULLE', role: t.founder, phone: contacts.founder_phone, whatsapp: contacts.founder_whatsapp, photo: '/optimized/founder.4dde2e826a64.webp', bio: branding[`founder_${locale}`] },
    { name: 'RITESH MANGULLE', role: t.cofounder, phone: contacts.cofounder_phone, whatsapp: contacts.cofounder_whatsapp, photo: '/optimized/co-founder.47e11c5fbddd.webp', bio: branding[`cofounder_${locale}`] },
  ];
  return (
    <div className="card-grid founder-grid">
      {members.map(({ name, role, photo, bio, phone, whatsapp }) => (
        <article className="card founder" key={name}>
          <Image src={photo} alt="" width={128} height={128} unoptimized />
          <h2 lang="en">{name}</h2>
          <p className="muted">{role}</p><PersonalContact phone={phone} whatsapp={whatsapp} locale={locale} />
          {bio && <p className="mt-3">{bio}</p>}
        </article>
      ))}
    </div>
  );
}
