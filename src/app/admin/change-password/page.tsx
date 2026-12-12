import { redirect } from 'next/navigation';
import { PasswordForm } from '@/components/password-form';
import { readAccount } from '@/lib/auth/session';
import { authMessages } from '@/lib/auth/messages';
import { passwordLabels } from '@/lib/auth/password-labels';
import { requestLocale } from '@/lib/request-locale';

export default async function AdminPasswordChange({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const account = await readAccount();
  if (account?.role !== 'admin') redirect('/login?role=admin');
  if (!account.needsPasswordChange) redirect('/dashboard/admin');
  const locale = await requestLocale();
  const params = await searchParams;
  return <section className="container section"><div className="card mx-auto max-w-lg">
    {params.login === '1' && <p role="status" className="status-note mb-4">{authMessages[locale].loginSuccess}</p>}
    <h1 className="mb-5 text-2xl!">{passwordLabels[locale].change}</h1><PasswordForm locale={locale} admin rotate />
  </div></section>;
}