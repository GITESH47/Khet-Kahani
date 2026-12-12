import { presentation } from '@/lib/presentation';
import { engagementMessages } from '@/lib/engagement/messages';
import Link from 'next/link';
import { logout } from '@/app/login/actions';
import { authMessages } from '@/lib/auth/messages';
import { requireAccount } from '@/lib/auth/session';
import { adminMessages } from '@/lib/administration/messages';
import { seedMessages } from '@/lib/seeds/messages';
import { shopMessages } from '@/lib/shops/messages';
import { requestLocale } from '@/lib/request-locale';

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ login?: string; registered?: string }> }) {
  const account = await requireAccount();
  const params = await searchParams;

  const locale = await requestLocale();
  const t = authMessages[locale];
  const title = account.role === 'farmer' ? t.farmerDashboard
    : account.role === 'shopkeeper' ? t.shopkeeperDashboard
      : account.role === 'admin' ? t.adminDashboard : t.dashboard;

  return (
    <section className="container section">
      <h1>{title}</h1>
      {params.login === '1' && <p role="status" className="status-note">{t.loginSuccess}</p>}
      {params.registered === '1' && <p role="status" className="status-note">{t.registrationSuccess}</p>}
      {typeof account.user.user_metadata.full_name === 'string' && <p>{account.user.user_metadata.full_name}</p>}
      <nav className="my-4 flex flex-wrap gap-3" aria-label={locale === 'hi' ? 'मुख्य नियंत्रण' : 'Main controls'}>
        {account.role === 'admin' && <Link className="button button-accent" href="/dashboard/admin">{adminMessages[locale].title}</Link>}
        {account.role === 'farmer' && <>
          <Link className="button button-accent" href="/dashboard/seeds">{seedMessages[locale].addLink}</Link>
          <Link className="button button-outline" href="/seeds">{seedMessages[locale].browseLink}</Link>
        </>}
        {account.role === 'shopkeeper' && <>
          <Link className="button button-accent" href="/dashboard/shop">{shopMessages[locale].addLink}</Link>
          <Link className="button button-outline" href="/shops">{shopMessages[locale].browseLink}</Link>
        </>}
      </nav>
      {account.role && <Link className="button button-outline my-4" href="/dashboard/favourites">{engagementMessages[locale].favourites}</Link>}
      {account.role && <Link className="button button-outline my-4" href="/dashboard/settings">{presentation[locale].settings}</Link>}
      <form action={logout}><button className="button button-outline">{t.logout}</button></form>
    </section>
  );
}