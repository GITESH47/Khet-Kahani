import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { kolkataDate, parseDate } from '../src/lib/mandi/model';
import { validateImage } from '../src/lib/uploads/image';

const admin = '00000000-0000-0000-0000-000000000001';
const farmer = '00000000-0000-0000-0000-000000000002';
const mandi = '10000000-0000-0000-0000-000000000001';
const latest = '20000000-0000-0000-0000-000000000001.jpg';
const replaced = '20000000-0000-0000-0000-000000000002.png';
const expired = '20000000-0000-0000-0000-000000000003.webp';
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
    insert into auth.users values ('${admin}', now()), ('${farmer}', now());
    create schema storage;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]
    );
    create table storage.objects (bucket_id text references storage.buckets(id), name text not null);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon, authenticated;
    grant select on storage.objects to anon;
    grant select, insert, delete on storage.objects to authenticated;
  `);
  for (const name of ['20261201000100_foundation', '20261201000200_authentication', '20261201000300_mandi']) {
    await db.exec(await readFile(`supabase/migrations/${name}.sql`, 'utf8'));
  }
  await db.exec(`
    insert into public.account_roles values
      ('${admin}', 'admin', now()), ('${farmer}', 'farmer', now());
    insert into public.mandis (id, name, district) values ('${mandi}', 'Test mandi', 'Test district');
    insert into public.mandi_rates (mandi_id, rate_date, photo_path)
    values ('${mandi}', public.mandi_today(), '${latest}'),
      ('${mandi}', public.mandi_today() - 30, '${expired}');
    insert into storage.objects values ('mandi-photos', '${latest}'), ('mandi-photos', '${expired}');
  `);
}, 30_000);

afterAll(async () => { await db?.close(); });

it('rolls over the Kolkata date at 18:30 UTC and rejects impossible dates', () => {
  expect(kolkataDate(new Date('2026-06-01T18:29:59Z'))).toBe('2026-06-01');
  expect(kolkataDate(new Date('2026-06-01T18:30:00Z'))).toBe('2026-06-02');
  expect(parseDate('2026-02-30')).toBeNull();
});

it('rejects mismatched content and images over the upload limit', async () => {
  const matching = new Uint8Array([255, 216, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const realImage = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#357629' } }).jpeg().toBuffer();
  const sanitized = await validateImage(new File([new Uint8Array(realImage)], 'photo.jpg', { type: 'image/jpeg' }));
  expect(sanitized?.file.type).toBe('image/webp');
  expect(await validateImage(new File([matching], 'photo.jpg', { type: 'image/jpeg' }))).toBeNull();
  expect(await validateImage(new File([matching], 'photo.png', { type: 'image/png' }))).toBeNull();
  expect(await validateImage(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'photo.jpg', { type: 'image/jpeg' }))).toBeNull();
});

it('hides expired rate rows and private photos from public queries', async () => {
  await db.exec('set role anon');
  try {
    expect((await db.query('select photo_path from public.mandi_rates')).rows).toEqual([{ photo_path: latest }]);
    expect((await db.query('select name from storage.objects')).rows).toEqual([{ name: latest }]);
  } finally {
    await db.exec('reset role');
  }
});

it('blocks non-admin mandi and photo creation', async () => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${farmer}';`);
  try {
    await expect(db.query("insert into public.mandis (name, district) values ('Attempt', 'Test district')"))
      .rejects.toMatchObject({ code: '42501' });
    await expect(db.query("insert into storage.objects values ('mandi-photos','attempt.jpg')"))
      .rejects.toMatchObject({ code: '42501' });
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
});

it('allows admins to create a mandi and enforces unique daily photos with queued replacement cleanup', async () => {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${admin}';`);
  try {
    await db.query("insert into public.mandis (name, district) values ('New mandi', 'Test district')");
    await expect(db.query(`
      insert into public.mandi_rates (mandi_id, rate_date, photo_path)
      values ($1, public.mandi_today(), $2)
    `, [mandi, replaced])).rejects.toMatchObject({ code: '23505' });
    await db.query('update public.mandi_rates set photo_path = $1 where photo_path = $2', [replaced, latest]);
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
  expect((await db.query('select photo_path from public.mandi_photo_cleanup')).rows).toEqual([{ photo_path: latest }]);
});

it('expires old rates and queues storage cleanup idempotently', async () => {
  await db.exec('set role service_role');
  try {
    expect(Number((await db.query<{ expired: number }>('select public.expire_mandi_rates() as expired')).rows[0].expired)).toBe(1);
    expect(Number((await db.query<{ expired: number }>('select public.expire_mandi_rates() as expired')).rows[0].expired)).toBe(0);
    expect((await db.query('select photo_path from public.mandi_photo_cleanup where photo_path = $1', [expired])).rows)
      .toEqual([{ photo_path: expired }]);
  } finally {
    await db.exec('reset role');
  }
});
