import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { afterAll, beforeAll, expect, it } from 'vitest';

let db: PGlite;
const firstUser = '00000000-0000-0000-0000-000000000001';
const secondUser = '00000000-0000-0000-0000-000000000002';

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } });
  // Stand-ins for schemas and roles created by Supabase before project migrations.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${firstUser}'), ('${secondUser}');
  `);
  await db.exec(await readFile('supabase/migrations/20261201000100_foundation.sql', 'utf8'));
  await db.exec(`
    set role service_role;
    insert into public.account_roles (user_id, role)
    values ('${firstUser}', 'farmer'), ('${secondUser}', 'shopkeeper');
    reset role;
  `);
}, 30_000);

afterAll(async () => {
  await db?.close();
});

it('installs PostgreSQL trigram search', async () => {
  const result = await db.query("select extensions.similarity('soybean', 'soybean') as score");
  expect(result.rows).toEqual([{ score: 1 }]);
});

it('blocks anonymous reads', async () => {
  await db.exec('set role anon');
  try {
    await expect(db.query('select * from public.account_roles')).rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('reset role');
  }
});

it('restricts authenticated role reads to their own identity and rejects role changes', async () => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${firstUser}';`);
  try {
    expect((await db.query('select role from public.account_roles')).rows).toEqual([{ role: 'farmer' }]);
    await expect(db.query("update public.account_roles set role = 'admin'")).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('delete from public.account_roles')).rejects.toMatchObject({ code: '42501' });
    await expect(db.query("insert into public.account_roles (user_id, role) values ($1, 'admin')", [firstUser]))
      .rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
});

it('prevents two roles for one account', async () => {
  await expect(db.query("insert into public.account_roles (user_id, role) values ($1, 'admin')", [firstUser]))
    .rejects.toMatchObject({ code: '23505' });
});


it('allows trusted provisioning without changing existing roles', async () => {
  await db.exec('set role service_role');
  try {
    expect((await db.query('select role from public.account_roles')).rows).toHaveLength(2);
    await expect(db.query("update public.account_roles set role = 'admin'")).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('delete from public.account_roles')).rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('reset role');
  }
});
