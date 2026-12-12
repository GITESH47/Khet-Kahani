import { FounderTeam } from '@/components/founder-team';
import { CommunityCards, contactLabels } from '@/components/social-contact';
import { readContacts } from '@/lib/contacts/server';
import { requestLocale } from '@/lib/request-locale';

export default async function Contact() {
  const [locale, contacts] = await Promise.all([requestLocale(), readContacts()]);
  return <section className="container section grid gap-7">
    <h1>{contactLabels[locale].title}</h1>
    <FounderTeam locale={locale} branding={{}} contacts={contacts} />
    <CommunityCards locale={locale} contacts={contacts} />
  </section>;
}

