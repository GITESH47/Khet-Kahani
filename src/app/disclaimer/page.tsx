import Link from 'next/link';
import { requestLocale } from '@/lib/request-locale';
import { presentation } from '@/lib/presentation';
import { shopMessages } from '@/lib/shops/messages';

export default async function MarketplaceDisclaimer() {
  const locale = await requestLocale();
  const t = shopMessages[locale];
  return <article className="container section">
    <h1>{presentation[locale].disclaimer}</h1>
    <p className="card my-5 max-w-3xl">{t.disclaimer}</p>
    <Link className="button button-outline" href="/shops">{t.title}</Link>
  </article>;
}
