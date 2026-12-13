import Link from 'next/link';
import { messages } from '@/lib/i18n';
import { policies } from '@/lib/policies';
import { presentation } from '@/lib/presentation';
import { requestLocale } from '@/lib/request-locale';

export async function PolicyPage({ policy }: { policy: keyof typeof policies }) {
  const locale = await requestLocale();
  return (
    <article className="container section">
      <h1>{presentation[locale][policy]}</h1>
      <div className="mt-5 grid max-w-3xl gap-4">{policies[policy][locale].map(([title, text]) => (
        <section key={title} className="card"><h2>{title}</h2><p className="mt-3">{text}</p></section>
      ))}</div>
      <Link className="button button-outline mt-4" href="/contact">{messages[locale].contact}</Link>
    </article>
  );
}
