import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asUser, first, marketplaceDb, second } from './helpers/marketplace-db';

const seed = '10000000-0000-0000-0000-000000000001';
const cover = `${first}/20000000-0000-0000-0000-000000000001.webp`;
const gallery = `${first}/20000000-0000-0000-0000-000000000002.webp`;
let db: PGlite;

beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops','20261201000600_engagement','20261201000700_admin',
    '20261201000800_branding','20261201000900_policy_acceptance','20261201001000_locations',
    '20261201001100_hardening','20261201001200_gallery','20261201001300_marketplace_views']);
  await db.query("insert into public.farmer_profiles (id,full_name,district,tehsil,village) values ($1,'Demo farmer','Indore','Depalpur','Demo village')", [first]);
  await db.query(`
    insert into public.seed_listings (id,farmer_id,seed_name,crop,variety,price,price_unit,quantity,quantity_unit,description,district,tehsil,village,photo_path)
    values ($1,$2,'Demo seed','Soybean','Demo',100,'kg',10,'kg','Test','Indore','Depalpur','Demo village',$3)
  `, [seed, first, cover]);
}, 30_000);
afterAll(async () => { await db?.close(); });

it('only permits the listing owner to attach a picture and hides archived gallery assets', async () => {
  const insert = 'insert into public.marketplace_photos (owner_id, seed_id, photo_path) values ($1,$2,$3)';
  await asUser(db, second, async () => {
    await expect(db.query(insert, [second, seed, gallery.replace(first, second)])).rejects.toMatchObject({ code: '42501' });
  });
  await asUser(db, first, async () => {
    await db.query("insert into storage.objects values ('seed-photos',$1)", [gallery]);
    await db.query(insert, [first, seed, gallery]);
    expect((await db.query('delete from storage.objects where name=$1 returning name', [gallery])).rows).toEqual([]);
  });
  await asUser(db, null, async () => {
    expect((await db.query('select name from storage.objects')).rows).toEqual([{ name: gallery }]);
  });
  await asUser(db, first, async () => {
    await db.query("update public.seed_listings set status='archived' where id=$1", [seed]);
  });
  await asUser(db, null, async () => {
    expect((await db.query('select name from storage.objects')).rows).toEqual([]);
  });
});


it('counts public listing impressions and restricts aggregate reads to the owner', async () => {
  await asUser(db, null, async () => {
    await db.query("select public.record_marketplace_view('farmer', $1)", [first]);
    await db.query("select public.record_marketplace_view('farmer', $1)", [first]);
    await db.query("select public.record_marketplace_view('seed', $1)", [seed]);
  });
  await asUser(db, second, async () => {
    expect((await db.query('select impressions from public.marketplace_views')).rows).toEqual([]);
  });
  await asUser(db, first, async () => {
    const { rows } = await db.query<{ impressions: number }>('select impressions from public.marketplace_views');
    expect(rows.map(({ impressions }) => Number(impressions))).toEqual([2]);
  });
});
