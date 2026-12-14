import { readContacts } from '@/lib/contacts/server';
import { ConnectSection } from '@/components/social-contact';
import { FounderTeam } from '@/components/founder-team';
import { readBranding } from '@/lib/administration/branding';
import { messages } from '@/lib/i18n';
import { requestLocale } from '@/lib/request-locale';

export default async function About() {
  const [locale, contacts, branding] = await Promise.all([requestLocale(), readContacts(), readBranding()]);
  const t = messages[locale];
  return (
    <section className="container section">
      <h1>{t.about}</h1>
      <p className="measure muted">{t.mission}</p>
      <FounderTeam locale={locale} contacts={contacts} branding={branding} />
    <ConnectSection contacts={contacts} locale={locale} /></section>
  );
}

