import { requestLocale } from '@/lib/request-locale';
import { authMessages } from '@/lib/auth/messages';

export default async function Loading() {
  const locale = await requestLocale();
  return <section className="container section" role="status">
    <p>{authMessages[locale].pending}</p>
    <div className="card-grid motion-safe:animate-pulse" aria-hidden="true">
      {[0, 1, 2].map((index) => <div key={index} className="h-40 rounded-xl bg-forest/10" />)}
    </div>
  </section>;
}
