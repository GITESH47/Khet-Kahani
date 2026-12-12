'use server';

import { redirect } from 'next/navigation';
import { eraseMarketplaceAccount } from '@/lib/auth/account-deletion';
import { requireAccount } from '@/lib/auth/session';
import { createRecoveryCode, passwordAuthReady, passwordService, takeAttempt } from '@/lib/auth/server-password';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type AccountDeletionState = '' | 'invalid' | 'failed' | 'unavailable' | 'deleted';
export type RecoveryCodeSettingsState = { error?: 'invalid' | 'failed' | 'unavailable'; code?: string };

export async function rotateRecoveryCode(_previous: RecoveryCodeSettingsState, form: FormData): Promise<RecoveryCodeSettingsState> {
  const account = await requireAccount();
  if (account.role === 'admin') return { error: 'failed' };
  const password = form.get('currentPassword');
  if (typeof password !== 'string' || !password || new TextEncoder().encode(password).length > 72 || !account.user.email) return { error: 'invalid' };
  const service = passwordService();
  if (!service || !passwordAuthReady(true)) return { error: 'unavailable' };
  const recoveryAttempt = await takeAttempt('recovery', account.user.email, 5, 900);
  if (recoveryAttempt === 'unavailable') return { error: 'unavailable' };
  if (recoveryAttempt === 'limited') return { error: 'failed' };
  const client = await createSupabaseServerClient(true);
  const confirmation = await client.auth.signInWithPassword({ email: account.user.email, password });
  if (confirmation.error || confirmation.data.user?.id !== account.user.id) return { error: 'failed' };
  const recovery = createRecoveryCode();
  if (!recovery) return { error: 'unavailable' };
  const { error } = await service.from('account_recovery_codes').upsert({ user_id: account.user.id, recovery_hash: recovery.hash }, { onConflict: 'user_id' });
  return error ? { error: 'failed' } : { code: recovery.code };
}

export async function deleteOwnAccount(_previous: AccountDeletionState, form: FormData): Promise<AccountDeletionState> {
  const account = await requireAccount();
  if (account.role === 'admin') return 'failed';
  const password = form.get('currentPassword');
  if (form.get('confirmation') !== 'DELETE' || typeof password !== 'string' || !password
    || new TextEncoder().encode(password).length > 72 || !account.user.email) {
    console.error('[account-erasure] Self-delete confirmation was invalid.');
    return 'invalid';
  }
  if (!passwordAuthReady()) {
    console.error('[account-erasure] Self-delete service is unavailable.');
    return 'unavailable';
  }
  const deletionAttempt = await takeAttempt('delete', account.user.email, 3, 900);
  if (deletionAttempt !== 'allowed') {
    console.error(`[account-erasure] Self-delete rate check returned ${deletionAttempt}.`);
    return deletionAttempt === 'unavailable' ? 'unavailable' : 'failed';
  }

  const client = await createSupabaseServerClient(true);
  const { data, error } = await client.auth.signInWithPassword({ email: account.user.email, password });
  if (error || data.user?.id !== account.user.id) {
    console.error(`[account-erasure] Self-delete password recheck failed (${error?.status ?? 'identity mismatch'}).`);
    return 'failed';
  }
  if (!await eraseMarketplaceAccount(account.user.id)) {
    console.error('[account-erasure] Self-delete did not complete.');
    return 'failed';
  }
  await client.auth.signOut({ scope: 'local' });
  redirect('/login?deleted=1');
}
