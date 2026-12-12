'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { createSupabaseServerClient, getSupabaseConfig } from '@/lib/supabase/server';
import { isAccountRole, isSignupRole, normalizeIndianMobile, type SignupRole } from '@/lib/auth/model';
import { authAlias, registrationName, validNewPassword } from '@/lib/auth/password';
import { captchaCookie, checkCaptcha, createRecoveryCode, passwordAuthReady, passwordService, recoveryCodeHash, takeAttempt } from '@/lib/auth/server-password';
import { readAccount } from '@/lib/auth/session';

export type AuthState = { error?: 'invalid' | 'captcha' | 'failed' | 'unavailable'; recoveryCode?: string; signedIn?: boolean; recoveryDone?: boolean };

export async function passwordLogin(_previous: AuthState, form: FormData): Promise<AuthState> {
  const accountRole = form.get('accountRole');
  if (!isAccountRole(accountRole)) return { error: 'failed' };
  const admin = accountRole === 'admin';
  const identity = form.get('identity');
  const password = form.get('password');
  const email = typeof identity === 'string' && identity.length <= 64 ? authAlias(identity, admin) : null;
  if (!email || typeof password !== 'string' || !password || new TextEncoder().encode(password).length > 72) return { error: 'failed' };
  if (!passwordAuthReady()) return { error: 'unavailable' };
  const attempt = await takeAttempt(admin ? 'admin' : 'login', email);
  if (attempt === 'unavailable') return { error: 'unavailable' };
  if (attempt === 'limited') return { error: 'failed' };

  const client = await createSupabaseServerClient(true);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    const status = error.status;
    const code = error.code ?? 'unknown';
    if (!status || status === 401 || status === 404 || status >= 500 || code === 'email_provider_disabled') {
      console.error('[auth] Supabase password sign-in service failed.', { status: status ?? 'network', code });
      return { error: 'unavailable' };
    }
    return { error: 'failed' };
  }
  if (!data.user) return { error: 'failed' };
  const [roleResult, suspensionResult, pendingResult, adminResult] = await Promise.all([
    client.from('account_roles').select('role').eq('user_id', data.user.id).maybeSingle(),
    client.rpc('account_is_suspended', { identity: data.user.id }),
    admin ? client.rpc('admin_password_pending') : Promise.resolve({ data: false, error: null }),
    admin ? client.rpc('is_admin') : Promise.resolve({ data: false, error: null }),
  ]);
  const authorizationError = roleResult.error ?? suspensionResult.error ?? pendingResult.error ?? adminResult.error;
  if (authorizationError) {
    console.error('[auth] Supabase account authorization check failed.', { code: authorizationError.code ?? 'unknown' });
    await client.auth.signOut({ scope: 'local' });
    return { error: 'unavailable' };
  }
  const row = roleResult.data;
  const suspended = suspensionResult.data;
  const pending = pendingResult.data;
  const authorized = adminResult.data;
  if (!row || row.role !== accountRole || suspended !== false || (admin && !pending && !authorized)) {
    await client.auth.signOut({ scope: 'local' });
    return { error: 'failed' };
  }
  if (admin) redirect(pending ? '/admin/change-password?login=1' : '/dashboard/admin?login=1');
  const next = form.get('next');
  const allowedNext = accountRole === 'farmer' && next === '/dashboard/seeds'
    ? '/dashboard/seeds'
    : accountRole === 'shopkeeper' && next === '/dashboard/shop' ? '/dashboard/shop' : '/dashboard';
  redirect(allowedNext + '?login=1');
}

export async function passwordRegister(role: SignupRole, _previous: AuthState, form: FormData): Promise<AuthState> {
  if (!isSignupRole(role)) return { error: 'invalid' };
  if (!passwordAuthReady(true)) return { error: 'unavailable' };
  const store = await cookies();
  const captcha = checkCaptcha(store.get(captchaCookie)?.value, form.get('captcha'));
  store.delete(captchaCookie);
  if (!captcha) return { error: 'captcha' };
  const captchaAttempt = await takeAttempt('captcha', captcha, 1, 600);
  if (captchaAttempt === 'unavailable') return { error: 'unavailable' };
  if (captchaAttempt === 'limited') return { error: 'captcha' };

  const phone = normalizeIndianMobile(form.get('identity'));
  const name = registrationName(form.get('name'));
  const password = form.get('password');
  if (!phone || !name || !validNewPassword(password) || password !== form.get('confirm') || form.get('consent') !== 'on') return { error: 'invalid' };

  const email = authAlias(phone)!;
  const service = passwordService();
  if (!service) return { error: 'unavailable' };
  const recovery = createRecoveryCode();
  if (!recovery) return { error: 'unavailable' };
  const registrationAttempt = await takeAttempt('register', email, 5, 900);
  if (registrationAttempt === 'unavailable') return { error: 'unavailable' };
  if (registrationAttempt === 'limited') return { error: 'failed' };
  const { data, error } = await service.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { full_name: name },
    app_metadata: { khet_kind: role, khet_phone: phone },
  });
  if (error || !data.user) {
    const status = error?.status;
    const code = error?.code ?? 'unknown';
    console.error('[auth] Supabase account creation failed.', { stage: 'create-user', status: status ?? 'unknown', code });
    const unavailable = !status || status === 401 || status === 404 || status >= 500 || code === 'email_provider_disabled';
    return { error: unavailable ? 'unavailable' : 'failed' };
  }

  const result = await service.rpc('provision_password_account', { identity: data.user.id, requested_role: role });
  if (result.error) {
    console.error('[auth] Supabase account role provisioning failed.', { code: result.error.code ?? 'unknown' });
    const { error: cleanupError } = await service.auth.admin.deleteUser(data.user.id);
    if (cleanupError) console.error('[auth] Supabase rollback of an incomplete account failed.', { status: cleanupError.status ?? 'unknown' });
    return { error: 'unavailable' };
  }
  const { error: recoveryError } = await service.from('account_recovery_codes').insert({ user_id: data.user.id, recovery_hash: recovery.hash });
  if (recoveryError) {
    console.error('[auth] Supabase recovery-code provisioning failed.', { code: recoveryError.code ?? 'unknown' });
    const { error: cleanupError } = await service.auth.admin.deleteUser(data.user.id);
    if (cleanupError) console.error('[auth] Supabase rollback of an incomplete account failed.', { status: cleanupError.status ?? 'unknown' });
    return { error: 'unavailable' };
  }
  const client = await createSupabaseServerClient(true);
  const session = await client.auth.signInWithPassword({ email, password });
  return { recoveryCode: recovery.code, signedIn: !session.error };
}

export async function recoverAccount(_previous: AuthState, form: FormData): Promise<AuthState> {
  if (!passwordAuthReady(true)) return { error: 'unavailable' };
  const phone = normalizeIndianMobile(form.get('identity'));
  const password = form.get('password');
  if (!phone || !validNewPassword(password) || password !== form.get('confirm')) return { error: 'invalid' };
  const email = authAlias(phone)!;
  const service = passwordService();
  if (!service) return { error: 'unavailable' };
  const codeHash = recoveryCodeHash(form.get('recoveryCode'));
  if (!codeHash) return { error: 'invalid' };
  const recoveryAttempt = await takeAttempt('recovery', email, 5, 900);
  if (recoveryAttempt === 'unavailable') return { error: 'unavailable' };
  if (recoveryAttempt === 'limited') return { error: 'failed' };
  const claim = randomUUID();
  const { data: identity, error: claimError } = await service.rpc('claim_account_recovery', {
    identity_email: email, supplied_hash: codeHash, claim_token: claim,
  });
  if (claimError || !identity) return { recoveryDone: true };
  const { error } = await service.auth.admin.updateUserById(identity, { password });
  if (error) {
    await service.rpc('finish_account_recovery', { identity, claim_token: claim, completed: false });
    return { error: 'failed' };
  }
  await service.rpc('revoke_account_sessions', { identity });
  await service.rpc('finish_account_recovery', { identity, claim_token: claim, completed: true });
  return { recoveryDone: true };
}

export async function rotateAdminPassword(_previous: AuthState, form: FormData): Promise<AuthState> {
  const account = await readAccount();
  if (account?.role !== 'admin' || !account.needsPasswordChange) redirect('/login?role=admin');
  if (!passwordAuthReady()) return { error: 'unavailable' };
  const password = form.get('password');
  const current = form.get('current');
  if (!validNewPassword(password) || password === current || password !== form.get('confirm') || typeof current !== 'string' || !account.user.email) return { error: 'invalid' };
  const service = passwordService();
  if (!service) return { error: 'unavailable' };
  const adminAttempt = await takeAttempt('admin', account.user.email);
  if (adminAttempt === 'unavailable') return { error: 'unavailable' };
  if (adminAttempt === 'limited') return { error: 'failed' };

  const client = await createSupabaseServerClient(true);
  const result = await client.auth.signInWithPassword({ email: account.user.email, password: current });
  if (result.error || result.data.user?.id !== account.user.id) return { error: 'failed' };
  const update = await client.auth.updateUser({ password });
  if (update.error) return { error: 'failed' };
  const ready = await service.rpc('finish_admin_password_change', { identity: account.user.id });
  if (ready.error) return { error: 'failed' };
  await client.auth.signOut({ scope: 'global' });
  redirect('/login?role=admin&changed=1');
}

export async function logout() {
  if (getSupabaseConfig()) {
    const client = await createSupabaseServerClient(true);
    await client.auth.signOut({ scope: 'local' });
  }
  redirect('/');
}
