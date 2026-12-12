import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asUser, first, marketplaceDb, second } from './helpers/marketplace-db';

const admin = '00000000-0000-0000-0000-000000000004';
let db: PGlite;
beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops','20261201000600_engagement','20261201000700_admin','20261201000800_branding']);
  await db.query('insert into auth.users (id, phone_confirmed_at) values ($1, now())', [admin]);
  await db.query("insert into public.account_roles (user_id, role) values ($1, 'admin')", [admin]);
  await db.query("insert into public.farmer_profiles (id, full_name, district, tehsil, village) values ($1, 'Fixture farmer', 'Indore', 'Test tehsil', 'Test village')", [first]);
}, 30_000);
afterAll(async () => { await db?.close(); });

it('restricts metrics and moderation to administrators', async () => {
  await asUser(db, second, async () => {
    await expect(db.query('select public.admin_stats()')).rejects.toMatchObject({ code: '42501' });
    await expect(db.query("select public.admin_moderate('hide','farmer',$1)", [first])).rejects.toMatchObject({ code: '42501' });
  });
  await asUser(db, admin, async () => {
    const { rows } = await db.query<{ metrics: { farmers: number; shopkeepers: number } }>('select public.admin_stats() as metrics');
    expect(rows[0].metrics).toMatchObject({ farmers: 2, shopkeepers: 1 });
  });
});

it('logs moderation and removes suspended or hidden content from public access', async () => {
  await asUser(db, admin, async () => {
    await db.query("select public.admin_moderate('hide','farmer',$1)", [first]);
  });
  await asUser(db, null, async () => {
    expect((await db.query('select id from public.farmer_profiles')).rows).toEqual([]);
  });
  await asUser(db, admin, async () => {
    await db.query("select public.admin_moderate('unhide','farmer',$1)", [first]);
    await db.query("select public.admin_moderate('suspend','account',$1)", [first]);
    expect((await db.query('select action from public.admin_audit_logs order by id')).rows)
      .toEqual([{ action: 'hide' }, { action: 'unhide' }, { action: 'suspend' }]);
  });
  await asUser(db, first, async () => {
    expect((await db.query("update public.farmer_profiles set full_name='Changed' returning id")).rows).toEqual([]);
  });
  await asUser(db, null, async () => {
    expect((await db.query('select id from public.farmer_profiles')).rows).toEqual([]);
  });
});

it('allows public branding reads but limits audited edits to admins', async () => {
  const sql = 'select public.admin_save_branding($1::jsonb)';
  const settings = JSON.stringify({ tagline_en: 'Test tagline' });
  await asUser(db, second, async () => {
    await expect(db.query(sql, [settings])).rejects.toMatchObject({ code: '42501' });
  });
  await asUser(db, admin, async () => { await db.query(sql, [settings]); });
  await asUser(db, null, async () => {
    expect((await db.query('select tagline_en from public.site_branding')).rows).toEqual([{ tagline_en: 'Test tagline' }]);
  });
});
