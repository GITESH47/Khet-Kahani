import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { asUser, first, marketplaceDb, second, shopkeeper } from './helpers/marketplace-db';
import { publicContact } from '../src/lib/seeds/model';

let db: PGlite;

beforeAll(async () => {
  db = await marketplaceDb();
  for (const farmer of [first, second]) {
    await asUser(db, farmer, async () => {
      await db.query(`
        insert into public.farmer_profiles (id, full_name, district, tehsil, village, contact_consent)
        values ($1, 'Test farmer', 'Indore', 'Depalpur', 'Test village', $2)
      `, [farmer, farmer === first]);
    });
  }
  await asUser(db, first, async () => {
    for (const [index, crop] of ['soybean', 'सोयाबीन'].entries()) {
      await db.query(`
        insert into public.seed_listings (
          farmer_id, seed_name, crop, variety, price, price_unit, quantity, quantity_unit, description, district, tehsil, village, photo_path
        ) values ($1, 'Test seed', $2, 'Demo', 100, 'kg', 12, 'kg', 'Fixture', 'Indore', 'Depalpur', 'Test village', $3)
      `, [first, crop, `${first}/10000000-0000-0000-0000-00000000000${index + 1}.jpg`]);
    }
  });
}, 30_000);

afterAll(async () => { await db?.close(); });

it('returns a single farmer with all matches for English, Hindi, and Hinglish crop aliases', async () => {
  await asUser(db, null, async () => {
    for (const query of ['Soybean', 'Soyabean', 'सोयाबीन']) {
      const { rows } = await db.query<{ farmer_id: string; matching_count: number }>(
        'select farmer_id, matching_count from public.search_seed_farmers($1)', [query]);
      expect(rows.map((row) => [row.farmer_id, Number(row.matching_count)])).toEqual([[first, 2]]);
    }
  });
});

it('searches individual seed listings by crop, variety, and district with the seed photo and consented phone', async () => {
  await asUser(db, null, async () => {
    const { rows } = await db.query<{
      seed_id: string; farmer_name: string; crop: string; variety: string; price: number;
      district: string; seed_photo_path: string; contact_phone: string | null;
    }>("select * from public.search_seed_listings('सोयाबीन', 'Demo', 'Indore')");
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => [row.farmer_name, row.district, Number(row.price), row.seed_photo_path, row.contact_phone]))
      .toEqual([
        ['Test farmer', 'Indore', 100, `${first}/10000000-0000-0000-0000-000000000002.jpg`, '+919000000001'],
        ['Test farmer', 'Indore', 100, `${first}/10000000-0000-0000-0000-000000000001.jpg`, '+919000000001'],
      ]);
    expect((await db.query("select * from public.search_seed_listings('सोयाबीन', 'No match', 'Indore')")).rows).toHaveLength(0);
  });
});

it('shows only verified and consented numbers and removes them when consent is revoked', async () => {
  await asUser(db, null, async () => {
    const { rows } = await db.query('select id, contact_phone from public.farmer_profiles order by id');
    expect(rows).toEqual([{ id: first, contact_phone: '+919000000001' }, { id: second, contact_phone: null }]);
  });
  await asUser(db, first, async () => {
    await db.query("update public.farmer_profiles set contact_consent = false, contact_phone = '+919000000009'");
  });
  await asUser(db, null, async () => {
    expect((await db.query('select contact_phone from public.farmer_profiles where id = $1', [first])).rows)
      .toEqual([{ contact_phone: null }]);
  });
});

it('keeps listings owned by their originating farmer and rejects cross-role publication', async () => {
  await asUser(db, second, async () => {
    expect((await db.query("update public.seed_listings set status='sold_out' returning id")).rows).toEqual([]);
    expect((await db.query('delete from public.seed_listings returning id')).rows).toEqual([]);
  });
  await asUser(db, shopkeeper, async () => {
    await expect(db.query(`
      insert into public.farmer_profiles (id, full_name, district, tehsil, village)
      values ($1, 'Test store', 'Indore', 'Depalpur', 'Test village')
    `, [shopkeeper])).rejects.toMatchObject({ code: '42501' });
  });
});

it('supports sold-out search, archives privately, and lets farmers delete their own listings', async () => {
  await asUser(db, first, async () => {
    await db.query("update public.seed_listings set status='sold_out'");
  });
  await asUser(db, null, async () => {
    expect((await db.query("select * from public.search_seed_farmers('Soyabean')")).rows).toHaveLength(0);
    expect((await db.query("select * from public.search_seed_farmers('Soyabean', availability_filter => 'sold_out')")).rows)
      .toHaveLength(1);
  });
  await asUser(db, first, async () => {
    await db.query("update public.seed_listings set status='archived'");
  });
  await asUser(db, null, async () => {
    expect((await db.query('select * from public.seed_listings')).rows).toHaveLength(0);
  });
  await asUser(db, first, async () => {
    expect((await db.query('delete from public.seed_listings returning id')).rows).toHaveLength(2);
  });
});

it('encodes localized WhatsApp text and accepts only valid Indian phone numbers', () => {
  const contact = publicContact('+919000000001', 'मक्का & बीज?');
  expect(contact?.call).toBe('tel:+919000000001');
  expect(new URL(contact!.whatsapp).searchParams.get('text')).toBe('मक्का & बीज?');
  expect(publicContact('javascript:alert(1)', 'Invalid')).toBeNull();
});
