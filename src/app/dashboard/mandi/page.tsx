import { MandiEditor } from '@/components/mandi-editor';
import { MandiAdmin } from '@/components/mandi-admin';
import { requireAccount } from '@/lib/auth/session';
import { readMandis, readRates } from '@/lib/mandi/data';
import { mandiMessages } from '@/lib/mandi/messages';
import { kolkataDate } from '@/lib/mandi/model';
import { requestLocale } from '@/lib/request-locale';

export default async function MandiAdminPage() {
  await requireAccount('admin');
  const locale = await requestLocale();
  const t = mandiMessages[locale];
  const mandis = await readMandis(true) ?? [];
  const rates = await readRates(mandis.map((mandi) => mandi.id));
  return (
    <section className="container section workspace-page">
      <header className="workspace-heading">
        <p className="eyebrow">{locale === 'hi' ? 'प्रशासन कार्यक्षेत्र' : 'Administrator workspace'}</p>
        <h1>{t.manage}</h1>
        <p className="muted">{locale === 'hi'
          ? 'पहले मंडी जोड़ें। फिर मंडी चुनकर तारीख और भाव की तस्वीर प्रकाशित करें; प्रकाशित भाव वेबसाइट के मंडी पेज और होम पेज पर दिखेंगे।'
          : 'Add each mandi once. Then choose a market, date, and rate photo; published rates appear on the mandi page and homepage.'}</p>
      </header>
      <MandiAdmin locale={locale} mandis={mandis.filter((mandi) => mandi.active)} rates={rates} date={kolkataDate()} />
      {mandis.length > 0 && <section className="card mt-5 grid gap-3">
        <h2>{t.manage}</h2>
        {mandis.map((mandi) => <MandiEditor mandi={mandi} locale={locale} key={mandi.id} />)}
      </section>}
    </section>
  );
}
