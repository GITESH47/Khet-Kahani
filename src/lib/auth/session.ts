import { cache } from 'react';
import { redirect } from 'next/navigation';
import { getSupabaseConfig, createSupabaseServerClient } from '@/lib/supabase/server';
import { hasSupabaseAuthCookie } from '@/lib/supabase/cookies';
import { isAccountRole, normalizeIndianMobile, type AccountRole } from './model';
import { cookies } from 'next/headers';

export const readAccount = cache(async () => {
  if (!getSupabaseConfig()) return null;
  if (!hasSupabaseAuthCookie((await cookies()).getAll())) return null;
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;
  const [{ data: row }, { data: suspended }] = await Promise.all([
    client.from('account_roles').select('role').eq('user_id', user.id).maybeSingle(),
    client.rpc('account_is_suspended', { identity: user.id }),
  ]);
  if (suspended !== false || !isAccountRole(row?.role) || row?.role !== user.app_metadata.khet_kind) return null;
  const role = row.role;
  let needsPasswordChange = false;
  if (role === 'admin') {
    const [{ data: pending }, { data: ready }] = await Promise.all([
      client.rpc('admin_password_pending'), client.rpc('is_admin'),
    ]);
    needsPasswordChange = pending === true;
    if (!needsPasswordChange && ready !== true) return null;
  }
  return { client, user, role, needsPasswordChange, mobile: normalizeIndianMobile(user.app_metadata.khet_phone) };
});

export async function requireAccount(role?: AccountRole) {
  const account = await readAccount();
  if (!account?.role) {
    const login = new URLSearchParams();
    if (role) login.set('role', role);
    if (role === 'farmer') login.set('next', '/dashboard/seeds');
    if (role === 'shopkeeper') login.set('next', '/dashboard/shop');
    redirect(role ? `/login?${login}` : '/login');
  }
  if (account.needsPasswordChange) redirect('/admin/change-password');
  if (role && account.role !== role) redirect('/dashboard');
  return account;
}
