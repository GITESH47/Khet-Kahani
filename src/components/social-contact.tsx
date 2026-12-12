import Link from 'next/link';
import { Instagram, Phone } from 'lucide-react';
import { displayPhone, whatsappNumber, type Contacts } from '@/lib/contacts/model';
import type { Locale } from '@/lib/i18n';

export const contactLabels = {
  hi: { title: 'संपर्क करें', call: 'अभी कॉल करें', follow: 'इंस्टाग्राम पर हमें फॉलो करें', join: 'व्हाट्सऐप समुदाय से जुड़ें', tooltip: 'खेत कहानी समुदाय से जुड़ें', connect: 'खेत कहानी परिवार से जुड़ें', instagram: 'खेत कहानी की खबरें और अपडेट देखें।' },
  en: { title: 'Contact Us', call: 'Call Now', follow: 'Follow us on Instagram', join: 'Join WhatsApp Community', tooltip: 'Join Khet Kahani Community', connect: 'Connect With Khet Kahani', instagram: 'Follow Khet Kahani for news and updates.' },
};

export function WhatsAppIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M12 2a9.8 9.8 0 0 0-8.48 14.72L2 22l5.42-1.42A9.8 9.8 0 1 0 12 2Zm0 17.8a8 8 0 0 1-4.31-1.25l-3.2.84.86-3.12A8 8 0 1 1 12 19.8Zm4.38-6.04c-.24-.12-1.4-.7-1.62-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06a6.52 6.52 0 0 1-3.24-2.83c-.24-.41.24-.38.69-1.27a.44.44 0 0 0-.02-.42l-.73-1.74c-.18-.44-.37-.38-.52-.39h-.45c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.65 1.53.66 2.13.72 2.9.61.47-.07 1.4-.57 1.6-1.13.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.45-.28Z" />
  </svg>;
}

export function PersonalContact({ phone, whatsapp, locale }: { phone: string; whatsapp: string; locale: Locale }) {
  return <div className="mt-3 grid gap-2">
    <p><bdi>{displayPhone(phone)}</bdi></p>
    <div className="flex flex-wrap gap-2">
      <a className="button button-outline" href={`tel:${phone}`}><Phone size={17} aria-hidden="true" />{contactLabels[locale].call}</a>
      <a className="button social-green" href={whatsappNumber(whatsapp)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />WhatsApp</a>
    </div>
  </div>;
}

export function CommunityCards({ contacts, locale }: { contacts: Contacts; locale: Locale }) {
  const t = contactLabels[locale];
  return <div className="grid gap-4 md:grid-cols-2">
    <section className="card grid justify-items-start gap-3 bg-[#edfaf0]">
      <span className="service-icon"><WhatsAppIcon /></span>
      <h2>{contacts[`heading_${locale}`]}</h2>
      <p>{contacts[`description_${locale}`]}</p>
      <a href={contacts.community_url} target="_blank" rel="noopener noreferrer" className="button social-green"><WhatsAppIcon />{t.join}</a>
    </section>
    <section className="card grid justify-items-start gap-3">
      <span className="service-icon"><Instagram size={20} aria-hidden="true" /></span>
      <h2>@{contacts.instagram_username}</h2>
      <p>{t.instagram}</p>
      <a href={contacts.instagram_url} target="_blank" rel="noopener noreferrer" className="button button-outline"><Instagram size={18} aria-hidden="true" />{t.follow}</a>
    </section>
  </div>;
}

export function ConnectSection({ contacts, locale }: { contacts: Contacts; locale: Locale }) {
  const t = contactLabels[locale];
  return <section className="container section grid gap-4">
    <h2>{t.connect}</h2>
    <CommunityCards contacts={contacts} locale={locale} />
    <Link className="button button-outline justify-self-start" href="/contact">{locale === 'hi' ? 'हमारी टीम से संपर्क करें' : 'Contact our team'}</Link>
  </section>;
}
