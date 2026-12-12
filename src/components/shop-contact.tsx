import { publicContact } from '@/lib/seeds/model';
import { seedMessages } from '@/lib/seeds/messages';
import { shopMessages } from '@/lib/shops/messages';
import type { Locale } from '@/lib/i18n';

export function ShopContact({ phone, name, locale, product }: { phone: string | null; name: string; locale: Locale; product?: string }) {
  const t = seedMessages[locale];
  const contact = publicContact(phone, `${shopMessages[locale].inquiry} ${name}${product ? ` · ${product}` : ''}`);
  if (!contact) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {!product && <><bdi>{phone}</bdi><a className="button button-outline" href={contact.call}>{t.call}</a></>}
      <a className="button button-outline" href={contact.whatsapp}>{t.whatsapp}</a>
    </div>
  );
}
