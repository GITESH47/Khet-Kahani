'use client';

import { useActionState, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { ArithmeticCaptcha } from './arithmetic-captcha';
import Link from 'next/link';
import { passwordLogin, passwordRegister, recoverAccount, rotateAdminPassword } from '@/app/login/actions';
import { rotateRecoveryCode } from '@/app/dashboard/settings/actions';
import { passwordLabels } from '@/lib/auth/password-labels';
import type { AccountRole, SignupRole } from '@/lib/auth/model';
import type { Locale } from '@/lib/i18n';

function PasswordField({ locale, name, label, autoComplete, minLength, maxLength = 72, required = true }: {
  locale: Locale; name: string; label: string; autoComplete: string; minLength?: number; maxLength?: number; required?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const t = passwordLabels[locale];
  const id = `auth-${name}`;

  return <div className="grid gap-1">
    <label htmlFor={id}>{label}</label>
    <span className="relative block">
      <input id={id} className="field pr-28" name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete}
        minLength={minLength} maxLength={maxLength} required={required} />
      <button type="button" className="absolute inset-y-0 right-2 inline-flex items-center gap-1 text-sm underline"
        aria-label={visible ? t.hidePassword : t.showPassword} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
        {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        <span>{visible ? t.hidePassword : t.showPassword}</span>
      </button>
    </span>
  </div>;
}

export function PasswordForm({ locale, role, loginRole, next, admin = false, rotate = false }: {
  locale: Locale; role?: SignupRole; loginRole?: AccountRole; next?: string; admin?: boolean; rotate?: boolean;
}) {
  const t = passwordLabels[locale];
  const initialRole = loginRole ?? (admin ? 'admin' : 'farmer');
  const [accountRole, setAccountRole] = useState<AccountRole>(initialRole);
  const handler = rotate ? rotateAdminPassword : role ? passwordRegister.bind(null, role) : passwordLogin;
  const [state, action, pending] = useActionState(handler, {});
  const [revision, refresh] = useState(0);
  if (state.recoveryCode) return <section className="grid gap-3" aria-labelledby="recovery-code-title">
    <p role="status" className="status-note">{t.registrationSaved}</p>
    <h3 id="recovery-code-title" className="font-bold">{t.recoveryCode}</h3>
    <p className="muted">{t.saveRecoveryCode}</p>
    <code className="select-all break-all rounded-lg bg-forest/5 p-3 text-lg font-bold tracking-wide">{state.recoveryCode}</code>
    <Link className="button button-accent justify-self-start" href={state.signedIn ? '/dashboard' : '/login'}>{state.signedIn ? t.continueDashboard : t.continue}</Link>
  </section>;
  return <form action={action} className="grid gap-4">
    {!role && !rotate && next && <input type="hidden" name="next" value={next} />}
    {role && <label className="grid gap-1">{t.name}<input className="field" name="name" autoComplete="name" minLength={2} maxLength={120} required /></label>}
    {!role && !rotate && <label className="grid gap-1">{t.accountType}
      <select className="field" name="accountRole" value={accountRole} onChange={(event) => setAccountRole(event.currentTarget.value as AccountRole)}>
        <option value="farmer">{t.farmerAccount}</option>
        <option value="shopkeeper">{t.shopkeeperAccount}</option>
        <option value="admin">{t.adminAccount}</option>
      </select>
    </label>}
    {!rotate && <label className="grid gap-1">{admin || (!role && accountRole === 'admin') ? t.username : t.mobile}
      <input className="field" name="identity" type={!role && accountRole === 'admin' ? 'text' : 'tel'}
        autoComplete="username" inputMode={!role && accountRole === 'admin' ? 'text' : 'tel'}
        placeholder={!role && accountRole === 'admin' ? t.adminHint : t.identityHint}
        maxLength={!role && accountRole === 'admin' ? 64 : 32} required />
    </label>}
    {!role && !rotate && accountRole === 'admin' && <p className="field-hint rounded-lg bg-forest/5 px-3 py-2">{t.adminAccessNote}</p>}
    {rotate && <PasswordField locale={locale} name="current" label={t.current} autoComplete="current-password" />}
    <PasswordField locale={locale} name="password" label={rotate ? t.newPassword : t.password}
      autoComplete={role || rotate ? 'new-password' : 'current-password'} minLength={role || rotate ? 8 : undefined} />
    {(role || rotate) && <PasswordField locale={locale} name="confirm" label={t.confirm} autoComplete="new-password" minLength={8} />}
    {role && <>
      <ArithmeticCaptcha locale={locale} revision={revision} />
      <button className="button button-outline justify-self-start" type="button" onClick={() => refresh((value) => value + 1)}>{locale === 'hi' ? 'नया सवाल' : 'New question'}</button>
      <label className="flex items-center gap-2"><input name="consent" type="checkbox" required />{t.consent}</label>
      <div className="flex gap-3"><Link className="underline" href="/terms">{t.terms}</Link><Link className="underline" href="/privacy">{t.privacy}</Link></div>
    </>}
    {(role || rotate) && <p className="muted">{t.passwordRule}</p>}
    <button className="button button-accent" disabled={pending}>{pending ? t.pending : rotate ? t.change : role ? t.register : t.login}</button>
    {state.error && <p role="alert">{t[state.error]}{role && <button type="button" className="ml-2 underline" onClick={() => refresh((value) => value + 1)}>{locale === 'hi' ? 'नया सवाल' : 'New question'}</button>}</p>}
  </form>;
}

export function RecoveryForm({ locale }: { locale: Locale }) {
  const t = passwordLabels[locale];
  const [state, action, pending] = useActionState(recoverAccount, {});
  if (state.recoveryDone) return <div className="grid gap-3">
    <p role="status" className="status-note">{t.recoveryDone}</p>
    <Link className="button button-accent justify-self-start" href="/login">{t.continue}</Link>
  </div>;
  return <form action={action} className="grid gap-4">
    <label className="grid gap-1">{t.mobile}
      <input className="field" name="identity" type="tel" inputMode="tel" autoComplete="username" maxLength={32} required />
    </label>
    <label className="grid gap-1">{t.recoveryCode}
      <input className="field font-mono uppercase" name="recoveryCode" autoComplete="off" spellCheck={false} maxLength={48} required />
    </label>
    <PasswordField locale={locale} name="password" label={t.newPassword} autoComplete="new-password" minLength={8} />
    <PasswordField locale={locale} name="confirm" label={t.confirm} autoComplete="new-password" minLength={8} />
    <p className="muted">{t.passwordRule}</p>
    <button className="button button-accent" disabled={pending}>{pending ? t.pending : t.recoverAccount}</button>
    {state.error && <p role="alert">{t[state.error]}</p>}
  </form>;
}

export function RecoveryCodeSettingsForm({ locale }: { locale: Locale }) {
  const t = passwordLabels[locale];
  const [state, action, pending] = useActionState(rotateRecoveryCode, {});
  if (state.code) return <div className="grid gap-3">
    <p role="status" className="status-note">{t.saveRecoveryCode}</p>
    <code className="select-all break-all rounded-lg bg-forest/5 p-3 text-lg font-bold tracking-wide">{state.code}</code>
  </div>;
  return <form action={action} className="grid max-w-xl gap-3">
    <PasswordField locale={locale} name="currentPassword" label={t.current} autoComplete="current-password" />
    <button className="button button-outline justify-self-start" disabled={pending}>{pending ? t.pending : t.generateRecoveryCode}</button>
    {state.error && <p role="alert">{t[state.error]}</p>}
  </form>;
}
