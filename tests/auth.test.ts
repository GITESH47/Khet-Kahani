import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { normalizeIndianMobile } from '../src/lib/auth/model';
import { authAlias } from '../src/lib/auth/password';
import { hasSupabaseAuthCookie } from '../src/lib/supabase/cookies';

const verified = '00000000-0000-0000-0000-000000000001';
const unverified = '00000000-0000-0000-0000-000000000002';
let db: PGlite;

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, phone_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${verified}', now()), ('${unverified}', null);
  `);
  for (const migration of ['20261201000100_foundation', '20261201000200_authentication']) {
    await db.exec(await readFile(`supabase/migrations/${migration}.sql`, 'utf8'));
  }
}, 30_000);

afterAll(async () => {
  await db?.close();
});

it.each(['9876543210', '+919876543210', '+91 98765-43210'])('normalizes Indian mobile %s', (input) => {
  expect(normalizeIndianMobile(input)).toBe('+919876543210');
});

it.each(['1234567890', '+445555555555', '987654321', '9876543210ext1'])('rejects invalid mobile %s', (input) => {
  expect(normalizeIndianMobile(input)).toBeNull();
});

it('maps only the approved admin IDs to admin Auth identities', () => {
  expect(authAlias('GITESH_ADMIN', true)).toBe('admin-gitesh_admin@accounts.khet-kahani.invalid');
  expect(authAlias('ritesh_admin', true)).toBe('admin-ritesh_admin@accounts.khet-kahani.invalid');
  expect(authAlias('not_an_admin', true)).toBeNull();
});

it('detects only Supabase session token cookies before checking a session', () => {
  expect(hasSupabaseAuthCookie([{ name: 'sb-project-auth-token' }])).toBe(true);
  expect(hasSupabaseAuthCookie([{ name: 'sb-project-auth-token.0' }])).toBe(true);
  expect(hasSupabaseAuthCookie([{ name: 'khet-kahani-language' }])).toBe(false);
  expect(hasSupabaseAuthCookie([{ name: 'sb-project-anon-key' }])).toBe(false);
});

it('lets a verified caller register only one immutable public role', async () => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${verified}';`);
  try {
    expect((await db.query("select public.register_account('farmer') as role")).rows).toEqual([{ role: 'farmer' }]);
    expect((await db.query("select public.register_account('shopkeeper') as role")).rows).toEqual([{ role: 'farmer' }]);
    await expect(db.query("select public.register_account('admin')")).rejects.toMatchObject({ code: '22023' });
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
});

it('blocks unverified registration and anonymous execution', async () => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${unverified}';`);
  try {
    await expect(db.query("select public.register_account('shopkeeper')")).rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
  await db.exec('set role anon');
  try {
    await expect(db.query("select public.register_account('shopkeeper')")).rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('reset role');
  }
});
