'use server';

import { contactFields, validateContacts } from '@/lib/contacts/model';


import { revalidatePath } from 'next/cache';
import { requireAccount } from '@/lib/auth/session';
import { brandingFields } from '@/lib/administration/branding';
import { asUuid } from '@/lib/mandi/model';
import { eraseMarketplaceAccount } from '@/lib/auth/account-deletion';
import { passwordAuthReady, takeAttempt } from '@/lib/auth/server-password';

type State = '' | 'saved' | 'failed';
export type ManagedDeletionState = '' | 'invalid' | 'failed' | 'deleted';

export async function deleteManagedAccount(_previous: ManagedDeletionState, form: FormData): Promise<ManagedDeletionState> {
  const { client, user } = await requireAccount('admin');
  const target = asUuid(form.get('target'));
  const password = form.get('currentPassword');
  if (!target || target === user.id || form.get('confirmation') !== 'DELETE'
    || typeof password !== 'string' || !password || new TextEncoder().encode(password).length > 72 || !user.email) return 'invalid';
  if (!passwordAuthReady()) return 'failed';
  if (await takeAttempt('delete', user.email, 3, 900) !== 'allowed') return 'failed';
  const confirmation = await client.auth.signInWithPassword({ email: user.email, password });
  if (confirmation.error || confirmation.data.user?.id !== user.id) return 'failed';
  const { error: auditError } = await client.rpc('admin_record_account_deletion', { identity: target });
  if (auditError || !await eraseMarketplaceAccount(target)) return 'failed';
  revalidatePath('/dashboard/admin');
  revalidatePath('/');
  revalidatePath('/seeds');
  revalidatePath('/shops');
  return 'deleted';
}

export async function moderate(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const kind = form.get('kind');
  const action = form.get('operation');
  const id = asUuid(form.get('target'));
  if (!id || typeof kind !== 'string' || typeof action !== 'string'
    || !['account', 'report', 'farmer', 'seed', 'shop', 'product', 'review'].includes(kind)
    || !['suspend', 'restore', 'dismiss', 'resolve', 'hide', 'unhide'].includes(action)) return 'failed';
  const { error } = await client.rpc('admin_moderate', { action, resource_kind: kind, resource_id: id });
  if (error) return 'failed';
  revalidatePath('/dashboard/admin');
  revalidatePath('/seeds');
  revalidatePath('/shops');
  revalidatePath('/seeds/[id]', 'page');
  revalidatePath('/shops/[id]', 'page');
  return 'saved';
}


export async function saveBranding(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const settings: Record<string, string | null> = {};
  for (const field of brandingFields) {
    const value = form.get(field);
    if (typeof value !== 'string' || value.length > (field.startsWith('tagline') ? 180 : 600)) return 'failed';
    settings[field] = value.trim() || null;
  }
  const { error } = await client.rpc('admin_save_branding', { settings });
  if (error) return 'failed';
  revalidatePath('/dashboard/admin');
  revalidatePath('/');
  revalidatePath('/about');
  return 'saved';
}

export async function saveContacts(_previous: State, form: FormData): Promise<State> {
  const { client } = await requireAccount('admin');
  const fields = Object.fromEntries(contactFields.map((key) => [key, form.get(key)]));
  const settings = validateContacts({ ...fields, floating: form.get('floating') === 'on' });
  if (!settings) return 'failed';
  const { error } = await client.rpc('admin_save_contacts', { input: settings });
  if (error) return 'failed';
  revalidatePath('/', 'layout');
  return 'saved';
}
