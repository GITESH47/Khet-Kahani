import Link from 'next/link';
import { RecoveryForm } from '@/components/password-form';
import { passwordLabels } from '@/lib/auth/password-labels';
import { passwordService, recoveryReady } from '@/lib/auth/server-password';
import { requestLocale } from '@/lib/request-locale';

export default async function RecoverAccountPage() {
  const locale = await requestLocale();
  const t = passwordLabels[locale];
  const ready = Boolean(passwordService()) && recoveryReady();
  return <section className="container section auth-section">
    <div className="card auth-card grid gap-4">
      <p className="eyebrow">{t.login}</p>
      <h1>{t.recoveryTitle}</h1>
      <p className="muted">{t.recoveryHelp}</p>
      {ready ? <RecoveryForm locale={locale} /> : <p role="status" className="status-note">{t.unavailable}</p>}
      <Link className="underline justify-self-start" href="/login">{t.continue}</Link>
    </div>
  </section>;
}
