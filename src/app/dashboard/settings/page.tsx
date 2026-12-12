import Link from 'next/link';
import { LanguageSwitcher } from '@/components/language-switcher';
import { AccountDeletionForm } from '@/components/account-deletion-form';
import { RecoveryCodeSettingsForm } from '@/components/password-form';
import { logout } from '@/app/login/actions';
import { authMessages } from '@/lib/auth/messages';
import { passwordLabels } from '@/lib/auth/password-labels';
import { requireAccount } from '@/lib/auth/session';
import { presentation } from '@/lib/presentation';
import { requestLocale } from '@/lib/request-locale';
import { recoveryReady } from '@/lib/auth/server-password';

export default async function AccountSettings() {
  const account = await requireAccount();
  const locale = await requestLocale();
  const t = presentation[locale];
  const auth = authMessages[locale];
  const profile = account.role === 'farmer' ? '/dashboard/seeds' : account.role === 'shopkeeper' ? '/dashboard/shop' : '/dashboard/admin';

  return <section className="container section grid gap-4">
    <h1>{t.settings}</h1>
    <div className="card grid max-w-xl gap-3">
      {account.mobile && <p>{locale === 'hi' ? 'खाते का मोबाइल नंबर' : 'Account mobile number'} · <bdi>{account.mobile}</bdi></p>}
      <div><LanguageSwitcher locale={locale} /></div>
      <Link className="button button-outline justify-self-start" href={profile}>{t.profileSettings}</Link>
      <form action={logout}><button className="button button-outline">{auth.logout}</button></form>
    </div>
    {account.role !== 'admin' && recoveryReady() && <section className="card grid gap-3">
      <h2>{locale === 'hi' ? 'खाता सुरक्षा कोड' : 'Account recovery code'}</h2>
      <p className="muted">{passwordLabels[locale].regenerateRecoveryHelp}</p>
      <RecoveryCodeSettingsForm locale={locale} />
    </section>}
    {account.role !== 'admin' && <section className="card grid gap-3 border border-red-900/20">
      <h2>{auth.deleteAccount}</h2>
      <p className="muted">{auth.deleteAccountHelp}</p>
      <AccountDeletionForm locale={locale} />
    </section>}
  </section>;
}
