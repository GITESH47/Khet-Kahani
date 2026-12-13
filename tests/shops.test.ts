import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asUser, first, marketplaceDb, shopkeeper } from './helpers/marketplace-db';

let db: PGlite;
const insertShop = `
  insert into public.shops (id, owner_name, name, description, address, district, website_url, photo_path, contact_consent)
  values ($1, 'Private owner', 'Test shop', 'Fixture', 'Sample address', 'Indore', 'https://example.in', $2, true)
`;
const photo = (user: string) => `${user}/10000000-0000-0000-0000-000000000001.jpg`;

beforeAll(async () => {
  db = await marketplaceDb(['20261201000500_shops']);
  await asUser(db, shopkeeper, async () => {
    await db.query(insertShop, [shopkeeper, photo(shopkeeper)]);
    for (const [index, name] of ['Demo Fertilizer A', 'Demo Fertilizer B'].entries()) {
      await db.query(`
        insert into public.shop_products (shop_id, name, company, category, description, price, photo_path)
        values ($1, $2, 'Test company', 'Fertilizer', 'Fixture', 100, $3)
      `, [shopkeeper, name, `${shopkeeper}/20000000-0000-0000-0000-00000000000${index + 1}.jpg`]);
    }
    await db.query(`insert into storage.objects (bucket_id,name) values
      ('shop-photos',$1),('product-photos',$2),('product-photos',$3)`, [
      photo(shopkeeper), `${shopkeeper}/20000000-0000-0000-0000-000000000001.jpg`,
      `${shopkeeper}/20000000-0000-0000-0000-000000000002.jpg`,
    ]);
  });
}, 30_000);

afterAll(async () => { await db?.close(); });

it('permits one shop for a shopkeeper and excludes farmers', async () => {
  await asUser(db, shopkeeper, async () => {
    await expect(db.query(insertShop, [shopkeeper, photo(shopkeeper)])).rejects.toMatchObject({ code: '23505' });
    await db.query("update public.shops set owner_name = 'Updated owner' where id = $1", [shopkeeper]);
    expect((await db.query('select public.read_shop_owner($1) as name', [shopkeeper])).rows)
      .toEqual([{ name: 'Updated owner' }]);
  });
  await asUser(db, first, async () => {
    await expect(db.query(insertShop, [first, photo(first)])).rejects.toMatchObject({ code: '42501' });
    expect((await db.query('delete from public.shop_products returning id')).rows).toEqual([]);
  });
});

it('folds multiple matching products into one shop with the consented contact number', async () => {
  await asUser(db, null, async () => {
    const result = await db.query<{ id: string; matching_count: number; contact_phone: string; website_url: string; product_name: string; product_photo_path: string }>(
      "select id, matching_count, contact_phone, website_url, product_name, product_photo_path from public.search_shops('fertilizer', 'Indore')");
    expect(result.rows.map(({ id, matching_count, contact_phone, website_url }) => [id, Number(matching_count), contact_phone, website_url]))
      .toEqual([[shopkeeper, 2, '+919000000003', 'https://example.in']]);
    expect(['Demo Fertilizer A', 'Demo Fertilizer B']).toContain(result.rows[0].product_name);
    expect([
      `${shopkeeper}/20000000-0000-0000-0000-000000000001.jpg`,
      `${shopkeeper}/20000000-0000-0000-0000-000000000002.jpg`,
    ]).toContain(result.rows[0].product_photo_path);
    expect((await db.query('select public.read_shop_owner($1) as name', [shopkeeper])).rows).toEqual([{ name: null }]);
    await expect(db.query('select owner_name from public.shops')).rejects.toMatchObject({ code: '42501' });
  });
});

it('serves shop and product photos to public visitors', async () => {
  await asUser(db, null, async () => {
    const { rows } = await db.query('select bucket_id,name from storage.objects order by bucket_id,name');
    expect(rows).toEqual([
      { bucket_id: 'product-photos', name: `${shopkeeper}/20000000-0000-0000-0000-000000000001.jpg` },
      { bucket_id: 'product-photos', name: `${shopkeeper}/20000000-0000-0000-0000-000000000002.jpg` },
      { bucket_id: 'shop-photos', name: photo(shopkeeper) },
    ]);
  });
});

it('allows owners to remove products and withdraw contact consent', async () => {
  await asUser(db, shopkeeper, async () => {
    expect((await db.query('delete from public.shop_products returning id')).rows).toHaveLength(2);
    await db.query('update public.shops set contact_consent = false where id = $1', [shopkeeper]);
  });
  await asUser(db, null, async () => {
    expect((await db.query("select * from public.search_shops('fertilizer')")).rows).toHaveLength(0);
    expect((await db.query('select contact_phone from public.shops')).rows).toEqual([{ contact_phone: null }]);
  });
});
