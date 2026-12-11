import { Instagram } from 'lucide-react';
import { messages } from '@/lib/i18n';
import { requestLocale } from '@/lib/request-locale';

export default async function Contact() {
  const t = messages[await requestLocale()];
  return (
    <section className="container section">
      <h1>{t.contact}</h1>
      <p className="muted">{t.contactText}</p>
      <a className="button button-outline" href="https://www.instagram.com/khet_kahani/">
        <Instagram size={20} aria-hidden="true" /> {t.instagram}
      </a>
    </section>
  );
}

