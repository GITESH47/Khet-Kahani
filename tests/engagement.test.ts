import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asUser, first, marketplaceDb, second, shopkeeper } from './helpers/marketplace-db';

let db: PGlite;

beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops','20261201000600_engagement']);
  await db.query(`insert into public.farmer_profiles (id, full_name, district, tehsil, village)
    values ($1, 'Test farmer', 'Indore', 'Depalpur', 'Fixture locality')`, [first]);
}, 30_000);
afterAll(async () => { await db?.close(); });

it('permits one community review, rejects self-reviews and protects moderation fields', async () => {
  const insert = 'insert into public.reviews (reviewer_id, farmer_id, rating) values ($1, $2, 4)';
  await asUser(db, first, async () => {
    await expect(db.query(insert, [first, first])).rejects.toMatchObject({ code: '23514' });
  });
  await asUser(db, second, async () => {
    await db.query(insert, [second, first]);
    await expect(db.query(insert, [second, first])).rejects.toMatchObject({ code: '23505' });
    await db.query('update public.reviews set rating = 5');
    await expect(db.query('update public.reviews set visible = false')).rejects.toMatchObject({ code: '42501' });
  });
  await asUser(db, null, async () => {
    expect((await db.query('select rating from public.reviews')).rows).toEqual([{ rating: 5 }]);
  });
});

it('keeps favourites and reports private to the submitting user', async () => {
  await asUser(db, shopkeeper, async () => {
    await db.query('insert into public.favourites (user_id, farmer_id) values ($1, $2)', [shopkeeper, first]);
    await db.query("insert into public.reports (reporter_id, farmer_id, reason) values ($1, $2, 'fake')", [shopkeeper, first]);
    expect((await db.query('select * from public.favourites')).rows).toHaveLength(1);
    expect((await db.query('select * from public.reports')).rows).toHaveLength(1);
  });
  await asUser(db, second, async () => {
    expect((await db.query('select * from public.favourites')).rows).toEqual([]);
    expect((await db.query('select * from public.reports')).rows).toEqual([]);
  });
});
