import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { districtName, districts } from '../src/lib/locations';
import { parseNearLocation } from '../src/lib/location-distance';
import { asUser, first, marketplaceDb, second, shopkeeper } from './helpers/marketplace-db';

let db: PGlite;
beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops','20261201000600_engagement','20261201000700_admin',
    '20261201000800_branding','20261201000900_policy_acceptance','20261201001000_locations','20261201001100_hardening']);
}, 30_000);
afterAll(async () => { await db?.close(); });

it('keeps UI and database district names in sync and restricts new records to Madhya Pradesh', async () => {
  expect(districtName('इंदौर')).toBe('Indore');
  expect(districtName('Pune')).toBeNull();
  await asUser(db, null, async () => {
    const { rows } = await db.query<{ name: string }>('select name from public.mp_districts');
    expect(rows.map(({ name }) => name).sort()).toEqual(districts.map(({ en }) => en).sort());
  });
  await asUser(db, first, async () => {
    const sql = "insert into public.farmer_profiles (id,full_name,district,tehsil,village) values ($1,'Demo farmer',$2,'Demo tehsil','Demo village')";
    await expect(db.query(sql, [first,'Pune'])).rejects.toMatchObject({ code: '23503' });
    await db.query(sql, [first,'Indore']);
  });
});

it('returns approximate distance only for shops with published coordinates', async () => {
  expect(parseNearLocation('22.72','75.86')).toEqual({ lat: 22.72, lon: 75.86 });
  expect(parseNearLocation('22.719845','75.857321')).toEqual({ lat: 22.719845, lon: 75.857321 });
  expect(parseNearLocation('22.1234567','75.86')).toBeNull();
  expect(parseNearLocation('22.72','')).toBeNull();
  expect(parseNearLocation('100.15','75')).toBeNull();
  await asUser(db, shopkeeper, async () => {
    await db.query(`
      insert into public.shops (id,owner_name,name,description,address,district,tehsil,village,pin,latitude,longitude,photo_path)
      values ($1,'Fixture owner','Fixture shop','Test','Sample address','Indore','Demo tehsil','Demo village','452001',22.72,75.86,$2)
    `, [shopkeeper, `${shopkeeper}/20000000-0000-0000-0000-000000000001.jpg`]);
  });
  await asUser(db, null, async () => {
    const { rows } = await db.query<{ distance_km: number }>(
      'select distance_km from public.search_shops(near_latitude => 22.82, near_longitude => 75.86)');
    expect(rows[0].distance_km).toBeCloseTo(11.1, 1);
  });
});

it('enforces review rate limits even after deleting prior reviews', async () => {
  await asUser(db, second, async () => {
    for (let index = 0; index < 20; index++) {
      await db.query('insert into public.reviews (reviewer_id, farmer_id, rating) values ($1,$2,4)', [second, first]);
      await db.query('delete from public.reviews where reviewer_id=$1', [second]);
    }
    await expect(db.query('insert into public.reviews (reviewer_id, farmer_id, rating) values ($1,$2,4)', [second, first]))
      .rejects.toMatchObject({ code: 'P0001' });
  });
});
