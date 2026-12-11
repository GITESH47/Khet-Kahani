import Link from 'next/link';
import { requestLocale } from '@/lib/request-locale';

const labels = {
  hi: { title: 'पेज नहीं मिला', home: 'होम पर जाएँ' },
  en: { title: 'Page not found', home: 'Go to home' },
};

export default async function NotFound() {
  const text = labels[await requestLocale()];
  return (
    <section className="container section">
      <h1 className="mb-5">{text.title}</h1>
      <Link className="button button-outline" href="/">{text.home}</Link>
    </section>
  );
}

