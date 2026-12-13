import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asUser, marketplaceDb } from './helpers/marketplace-db';

const identity = '00000000-0000-0000-0000-000000000005';
let db: PGlite;
beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops','20261201000600_engagement','20261201000700_admin',
    '20261201000800_branding','20261201000900_policy_acceptance']);
  await db.query('insert into auth.users (id, phone_confirmed_at) values ($1, now())', [identity]);
}, 30_000);
afterAll(async () => { await db?.close(); });

it('requires policy acceptance and records it atomically with farmer or shopkeeper registration', async () => {
  await asUser(db, identity, async () => {
    await expect(db.query("select public.register_account('shopkeeper', false)")).rejects.toMatchObject({ code: '22023' });
    await expect(db.query("select public.register_account('admin', true)")).rejects.toMatchObject({ code: '22023' });
    expect((await db.query("select public.register_account('shopkeeper', true) as role")).rows).toEqual([{ role: 'shopkeeper' }]);
    expect((await db.query("select public.register_account('farmer', true) as role")).rows).toEqual([{ role: 'shopkeeper' }]);
    await expect(db.query('select * from public.account_policy_acceptance')).rejects.toMatchObject({ code: '42501' });
  });
  expect((await db.query('select user_id,policy_version from public.account_policy_acceptance')).rows)
    .toEqual([{ user_id: identity, policy_version: '2026-12-01' }]);
});
