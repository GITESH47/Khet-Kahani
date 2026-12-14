import { ContactAdmin } from '@/components/contact-admin';
import { readContacts } from '@/lib/contacts/server';
import { BrandingAdmin } from '@/components/branding-admin';
import { readBranding } from '@/lib/administration/branding';
import Link from 'next/link';
import { ModerationForm } from '@/components/moderation-form';
import { ManagedAccountDeletionForm } from '@/components/account-deletion-form';
import { adminMessages } from '@/lib/administration/messages';
import { requireAccount } from '@/lib/auth/session';
import { authMessages } from '@/lib/auth/messages';
import type { AccountRole } from '@/lib/auth/model';
import { engagementMessages } from '@/lib/engagement/messages';
import { reasons, type TargetKind } from '@/lib/engagement/model';
import { requestLocale } from '@/lib/request-locale';
import { seedMessages } from '@/lib/seeds/messages';

const metrics = ['farmers','shopkeepers','shops','seeds','products','mandis','today','reports'] as const;
const targets = ['farmer','seed','shop','product','review'] as const;
type Account = { user_id: string; role: AccountRole; suspended: boolean };
type Report = {
  id: string; reason: (typeof reasons)[number]; details: string | null;
} & Record<`${TargetKind}_id`, string | null>;
type Audit = { id: number; admin_id: string | null; action: 'suspend' | 'restore' | 'dismiss' | 'resolve' | 'hide' | 'unhide' | 'brand' | 'insert' | 'update' | 'delete'; target_kind: TargetKind | 'account' | 'report' | 'site' | 'mandi' | 'rate'; target_id: string; created_at: string };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ page?: string; login?: string }> }) {
  const [{ client }, locale, params] = await Promise.all([requireAccount('admin'), requestLocale(), searchParams]);
  const t = adminMessages[locale];
  const pageParam = params.page;
  const page = pageParam && /^\d{1,5}$/.test(pageParam) ? Math.max(1, Number(pageParam)) : 1;

  const [{ data: stats }, { data: rawAccounts }, { data: rawReports }, { data: rawAudit }, branding, contacts] = await Promise.all([
    client.rpc('admin_stats'),
    client.rpc('admin_accounts', { page_number: page }),
    client.from('reports').select('id,farmer_id,seed_id,shop_id,product_id,review_id,reason,details').eq('status', 'pending')
      .order('created_at', { ascending: true }).limit(50),
    client.from('admin_audit_logs').select('id,admin_id,action,target_kind,target_id,created_at')
      .order('created_at', { ascending: false }).limit(25),
    readBranding(),
    readContacts(),
  ]);
  const accounts = (rawAccounts ?? []) as Account[];
  const reports = (rawReports ?? []) as Report[];
  const audit = (rawAudit ?? []) as Audit[];
  const labels = engagementMessages[locale];

  return (
    <section className="container section grid gap-6">
      <h1>{t.title}</h1>
      {params.login === '1' && <p role="status" className="status-note">{authMessages[locale].loginSuccess}</p>}
      <nav aria-label={t.controls} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link className="card flex flex-col gap-2 hover:border-forest" href="/dashboard/mandi"><strong>{t.rateControl}</strong><span className="muted">{locale === 'hi' ? 'मंडी चुनें और आज के भाव की तस्वीर प्रकाशित करें।' : 'Choose a mandi and publish today’s rate photo.'}</span></Link>
        <Link className="card flex flex-col gap-2 hover:border-forest" href="#reports"><strong>{t.communityControl}</strong><span className="muted">{locale === 'hi' ? 'उपयोगकर्ता रिपोर्ट की समीक्षा करें।' : 'Review reports submitted by users.'}</span></Link>
        <Link className="card flex flex-col gap-2 hover:border-forest" href="#accounts"><strong>{t.accountControl}</strong><span className="muted">{locale === 'hi' ? 'पंजीकृत खाते देखें और कार्रवाई करें।' : 'Review registered accounts and take action.'}</span></Link>
        <Link className="card flex flex-col gap-2 hover:border-forest" href="#site-settings"><strong>{t.siteControl}</strong><span className="muted">{locale === 'hi' ? 'वेबसाइट की ब्रांडिंग और संपर्क जानकारी बदलें।' : 'Update website branding and contact details.'}</span></Link>
      </nav>
      {stats ? <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{metrics.map((key) => (
        <div className="card" key={key}><dt>{t[key]}</dt><dd className="mt-1 text-3xl font-bold">{Number(stats[key]).toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')}</dd></div>
      ))}</dl> : <p>{t.unavailable}</p>}
      <section id="reports" className="card">
        <h2>{t.reports}</h2>
        {!reports.length && <p>{t.noReports}</p>}
        <ul className="mt-3 grid gap-3">{reports.map((report) => {
          const kind = targets.find((item) => report[`${item}_id`]);
          return <li className="rounded-lg border border-forest/15 p-3" key={report.id}>
            <p className="font-bold">{labels[report.reason]}</p>
            {report.details && <p className="break-words">{report.details}</p>}
            {kind && <div className="my-2">
              <p>{t[kind]} <code className="break-all">{report[`${kind}_id`]}</code></p>
              <ModerationForm locale={locale} kind={kind} target={report[`${kind}_id`] ?? undefined} operations={['hide','unhide']} />
            </div>}
            <ModerationForm locale={locale} kind="report" target={report.id} operations={['dismiss','resolve']} />
          </li>;
        })}</ul>
      </section>
      <section id="accounts" className="card">
        <h2>{t.accounts}</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">{accounts.slice(0, 20).map((row) => <li className="rounded-lg border border-forest/15 p-3" key={row.user_id}>
          <p className="font-bold">{t[row.role]}</p>
          <p className="break-all"><code>{row.user_id}</code></p>
          {row.role !== 'admin' && <>
            <ModerationForm locale={locale} kind="account" target={row.user_id} operations={[row.suspended ? 'restore' : 'suspend']} />
            <ManagedAccountDeletionForm locale={locale} target={row.user_id} />
          </>}
        </li>)}</ul>
        <div className="mt-3 flex gap-2">
          {page > 1 && <Link className="button button-outline" href={`?page=${page - 1}`}>{seedMessages[locale].prev}</Link>}
          {accounts.length > 20 && <Link className="button button-outline" href={`?page=${page + 1}`}>{seedMessages[locale].next}</Link>}
        </div>
      </section>
      <div id="site-settings" className="grid gap-5"><BrandingAdmin locale={locale} values={branding} /><ContactAdmin locale={locale} values={contacts} /></div>
      <section className="card max-w-lg">
        <h2>{t.actions}</h2>
        <ModerationForm locale={locale} operations={['hide','unhide']} />
      </section>
      <section className="card">
        <h2>{t.activity}</h2>
        {!audit.length && <p>{t.noActivity}</p>}
        <ul className="mt-3 grid gap-3">{audit.map((row) => <li className="break-words" key={row.id}>
          <strong>{t[row.action]} · {t[row.target_kind]}</strong> · <code className="break-all">{row.target_id}</code>
          {' · '}<time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })}</time>
          {row.admin_id && <> · <code className="break-all">{row.admin_id}</code></>}
        </li>)}</ul>
      </section>
    </section>
  );
}
