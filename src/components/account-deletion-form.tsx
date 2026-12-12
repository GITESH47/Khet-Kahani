'use client';

import { useActionState } from 'react';
import { deleteOwnAccount } from '@/app/dashboard/settings/actions';
import { authMessages } from '@/lib/auth/messages';
import { passwordLabels } from '@/lib/auth/password-labels';
import { deleteManagedAccount } from '@/app/dashboard/admin/actions';
import { adminMessages } from '@/lib/administration/messages';
import type { Locale } from '@/lib/i18n';

export function AccountDeletionForm({ locale }: { locale: Locale }) {
  const t = authMessages[locale];
  const fields = passwordLabels[locale];
  const [state, action, pending] = useActionState(deleteOwnAccount, '');
  return <form action={action} className="grid max-w-xl gap-3">
    <label className="grid gap-1">{fields.current}
      <input className="field" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={72} required />
    </label>
    <label className="grid gap-1">{locale === 'hi' ? 'पुष्टि के लिए DELETE लिखें' : 'Type DELETE to confirm'}
      <input className="field" name="confirmation" autoComplete="off" pattern="DELETE" maxLength={6} required />
    </label>
    <button className="button button-outline justify-self-start" disabled={pending}>{pending ? t.pending : t.deleteAccount}</button>
    {state === 'invalid' && <p role="alert">{t.deletionInvalid}</p>}
    {state === 'failed' && <p role="alert">{t.deletionFailed}</p>}
    {state === 'unavailable' && <p role="alert">{t.deletionUnavailable}</p>}
  </form>;
}

export function ManagedAccountDeletionForm({ locale, target }: { locale: Locale; target: string }) {
  const t = adminMessages[locale];
  const fields = passwordLabels[locale];
  const auth = authMessages[locale];
  const [state, action, pending] = useActionState(deleteManagedAccount, '');
  return <details className="mt-2 rounded-lg border border-red-900/20 p-3">
    <summary className="cursor-pointer font-semibold">{t.deleteAccount}</summary>
    <p className="my-2 muted">{t.deleteAccountHelp}</p>
    <form action={action} className="grid gap-3">
      <input type="hidden" name="target" value={target} />
      <label className="grid gap-1">{fields.current}
        <input className="field" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={72} required />
      </label>
      <label className="grid gap-1">{locale === 'hi' ? 'पुष्टि के लिए DELETE लिखें' : 'Type DELETE to confirm'}
        <input className="field" name="confirmation" autoComplete="off" pattern="DELETE" maxLength={6} required />
      </label>
      <button className="button button-outline justify-self-start" disabled={pending}>{pending ? auth.pending : t.deleteAccount}</button>
      {state === 'invalid' && <p role="alert">{auth.deletionInvalid}</p>}
      {state === 'failed' && <p role="alert">{t.failed}</p>}
      {state === 'deleted' && <p role="status">{t.deleted}</p>}
    </form>
  </details>;
}
