import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { asUser, first, marketplaceDb } from './helpers/marketplace-db';
import { authAlias, validNewPassword } from '../src/lib/auth/password';
import { checkCaptcha, makeCaptcha } from '../src/lib/auth/server-password';
import { contactDefaults, validateContacts } from '../src/lib/contacts/model';

const admin = '00000000-0000-0000-0000-000000000009';
const session = '00000000-0000-0000-0000-000000000099';
let db: PGlite;

beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops','20261201000600_engagement','20261201000700_admin',
    '20261201000800_branding','20261201000900_policy_acceptance','20261201001000_locations',
    '20261201001100_hardening','20261201001200_gallery','20261201001300_marketplace_views',
    '20261201001400_contacts','20261201001500_password_auth','20261213000100_hosted_admin_provisioning']);
  await db.query("insert into auth.users(id,raw_app_meta_data) values ($1,'{\"khet_kind\":\"admin\"}')", [admin]);
  await db.exec('set role service_role');
  await db.query("select public.provision_password_account($1,'admin')", [admin]);
  await db.exec('reset role');
});

afterAll(async () => { await db?.close(); });

it('uses distinct canonical aliases and validates new passwords', () => {
  expect(authAlias('92037-05045')).toBe(authAlias('+919203705045'));
  expect(authAlias('gitesh_admin')).toBeNull();
  expect(authAlias('gitesh_admin', true)).toContain('admin-gitesh_admin@');
  expect(validNewPassword('short')).toBe(false);
  expect(validNewPassword('1234567')).toBe(false);
  expect(validNewPassword('12345678')).toBe(true);
  expect(validNewPassword('valid-long-password')).toBe(true);
});

it('authenticates only a signed, unexpired CAPTCHA answer', () => {
  vi.stubEnv('CAPTCHA_SECRET', 'test-secret-long-enough-for-deterministic-testing');
  try {
    const challenge = makeCaptcha()!;
    expect(checkCaptcha(challenge.token, challenge.answer)).toMatch(/^[a-f0-9]{32}$/);
    expect(checkCaptcha(challenge.token, '000000')).toBeNull();
    expect(checkCaptcha(challenge.token, challenge.answer, Date.now() + 600_000)).toBeNull();
    expect(checkCaptcha(challenge.token.slice(1), challenge.answer)).toBeNull();
  } finally { vi.unstubAllEnvs(); }
});

it('rejects deceptive external URLs and validates canonical defaults', () => {
  expect(validateContacts(contactDefaults)).toEqual(contactDefaults);
  expect(validateContacts({ ...contactDefaults, community_url: 'https://chat.whatsapp.com.evil.example/token' })).toBeNull();
  expect(validateContacts({ ...contactDefaults, instagram_username: 'another' })).toBeNull();
});

it('requires rotation and a newer session before contacts can be edited', async () => {
  await db.query("insert into auth.sessions (id,user_id,created_at) values ($1,$2,now()-interval '1 minute')", [session, admin]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ session_id: session })]);
  const update = 'select public.admin_save_contacts($1::jsonb)';
  const edited = { ...contactDefaults, floating: false };
  await asUser(db, first, async () => {
    await expect(db.query(update, [JSON.stringify(edited)])).rejects.toMatchObject({ code: '42501' });
  });
  await asUser(db, admin, async () => {
    expect((await db.query('select public.admin_password_pending() as pending')).rows).toEqual([{ pending: true }]);
    await expect(db.query(update, [JSON.stringify(edited)])).rejects.toMatchObject({ code: '42501' });
  });
  await db.exec('set role service_role');
  await db.query('select public.finish_admin_password_change($1)', [admin]);
  await db.exec('reset role');
  await asUser(db, admin, async () => {
    await expect(db.query(update, [JSON.stringify(edited)])).rejects.toMatchObject({ code: '42501' });
  });
  await db.query('update auth.sessions set created_at=clock_timestamp() where id=$1', [session]);
  await asUser(db, admin, async () => {
    await db.query(update, [JSON.stringify({ ...edited, ignored: 'secret should not be public' })]);
    await expect(db.query(update, [JSON.stringify({ ...edited, community_url: 'javascript:alert(1)' })])).rejects.toMatchObject({ code: '23514' });
  });
  await asUser(db, null, async () => {
    expect((await db.query('select settings from public.site_contacts')).rows).toEqual([{ settings: edited }]);
  });
});

it('makes CAPTCHA authorization single use across concurrent browser requests', async () => {
  await db.exec('set role service_role');
  try {
    const verify = "select public.take_password_attempt('captcha', $1, 1, 600) as allowed";
    expect((await db.query(verify, ['a'.repeat(64)])).rows).toEqual([{ allowed: true }]);
    expect((await db.query(verify, ['a'.repeat(64)])).rows).toEqual([{ allowed: false }]);
  } finally { await db.exec('reset role'); }
});


it('provisions both marketplace roles without a verified phone and restricts provisioning to the service role', async () => {
  const records = [
    ['00000000-0000-0000-0000-000000000007', 'farmer'],
    ['00000000-0000-0000-0000-000000000008', 'shopkeeper'],
  ];
  for (const [identity, role] of records) {
    await db.query('insert into auth.users(id,raw_app_meta_data) values ($1,$2::jsonb)',
      [identity, JSON.stringify({ khet_kind: role, khet_phone: '+919000000009' })]);
  }
  await asUser(db, first, async () => {
    await expect(db.query('select public.provision_password_account($1,$2)', records[0])).rejects.toMatchObject({ code: '42501' });
  });
  await db.exec('set role service_role');
  try {
    await expect(db.query("select public.provision_password_account($1,'admin')", [records[0][0]])).rejects.toMatchObject({ code: '22023' });
    for (const entry of records) await db.query('select public.provision_password_account($1,$2)', entry);
  } finally { await db.exec('reset role'); }
  expect((await db.query('select count(*)::int as count from public.account_policy_acceptance')).rows).toEqual([{ count: 2 }]);
});

it('safely resumes hosted admin provisioning, preserves an existing role state, and rejects role conflicts', async () => {
  const email = 'admin-gitesh_admin@accounts.khet-kahani.invalid';
  const identity = '00000000-0000-0000-0000-000000000005';
  const conflictEmail = 'admin-ritesh_admin@accounts.khet-kahani.invalid';
  const conflictIdentity = '00000000-0000-0000-0000-000000000006';

  await db.exec('set role service_role');
  try {
    expect((await db.query('select public.provision_hosted_admin($1) as status', [email])).rows)
      .toEqual([{ status: 'missing' }]);
  } finally { await db.exec('reset role'); }
  expect((await db.query('select count(*)::int as count from public.account_roles where user_id=$1', [identity])).rows)
    .toEqual([{ count: 0 }]);

  const adminMetadata = JSON.stringify({ khet_kind: 'admin' });
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values ($1,$2,now(),$3::jsonb)',
    [identity, email, adminMetadata]);
  await db.exec('set role service_role');
  try {
    expect((await db.query('select public.provision_hosted_admin($1) as status', [email])).rows)
      .toEqual([{ status: 'ready' }]);
  } finally { await db.exec('reset role'); }

  expect((await db.query('select role from public.account_roles where user_id=$1', [identity])).rows)
    .toEqual([{ role: 'admin' }]);
  const rotationState = (await db.query('select ready_at from public.admin_password_state where user_id=$1', [identity])).rows[0];
  expect(rotationState).toEqual({ ready_at: null });

  const readyAt = new Date('2026-12-13T08:00:00.000Z');
  await db.query('update public.admin_password_state set ready_at=$2 where user_id=$1', [identity, readyAt]);
  await db.exec('set role service_role');
  try {
    expect((await db.query('select public.provision_hosted_admin($1) as status', [email])).rows)
      .toEqual([{ status: 'ready' }]);
  } finally { await db.exec('reset role'); }
  expect((await db.query('select ready_at from public.admin_password_state where user_id=$1', [identity])).rows[0])
    .toEqual({ ready_at: readyAt });

  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values ($1,$2,now(),$3::jsonb)',
    [conflictIdentity, conflictEmail, adminMetadata]);
  await db.query("insert into public.account_roles(user_id,role) values ($1,'farmer')", [conflictIdentity]);
  await db.exec('set role service_role');
  try {
    await expect(db.query('select public.provision_hosted_admin($1)', [conflictEmail]))
      .rejects.toMatchObject({ code: '23514' });
  } finally { await db.exec('reset role'); }
  expect((await db.query('select role from public.account_roles where user_id=$1', [conflictIdentity])).rows)
    .toEqual([{ role: 'farmer' }]);
  expect((await db.query('select count(*)::int as count from public.admin_password_state where user_id=$1', [conflictIdentity])).rows)
    .toEqual([{ count: 0 }]);
});
