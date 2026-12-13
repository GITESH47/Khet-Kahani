import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

export const first = '00000000-0000-0000-0000-000000000001';
export const second = '00000000-0000-0000-0000-000000000002';
export const shopkeeper = '00000000-0000-0000-0000-000000000003';

export async function marketplaceDb(extra: string[] = []) {
  const db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text unique, email_confirmed_at timestamptz, phone_confirmed_at timestamptz, phone text, raw_app_meta_data jsonb);
    create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users(id), created_at timestamptz not null);
    create function auth.jwt() returns jsonb language sql stable
      as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users (id,email,phone_confirmed_at,phone) values
      ('${first}', 'mobile-919000000001@accounts.khet-kahani.invalid', now(), '919000000001'),
      ('${second}', 'mobile-919000000002@accounts.khet-kahani.invalid', now(), '919000000002'),
      ('${shopkeeper}', 'mobile-919000000003@accounts.khet-kahani.invalid', now(), '919000000003');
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
  const applyHostedAdminMigration = extra.includes('20261213000100_hosted_admin_provisioning');
  const additional = extra.filter((name) => name !== '20261213000100_hosted_admin_provisioning');
  const migrations = [
    '20261201000100_foundation', '20261201000200_authentication', '20261201000300_mandi', '20261201000400_seeds', ...additional,
    '20261201001600_seed_listing_search',
  ];
  if (extra.includes('20261201000500_shops')) migrations.push('20261201001700_shop_profile_search', '20261201001800_fix_shop_photo_visibility');
  if (applyHostedAdminMigration) migrations.push('20261213000100_hosted_admin_provisioning');
  for (const name of migrations) {
    await db.exec(await readFile(`supabase/migrations/${name}.sql`, 'utf8'));
  }
  await db.exec(`insert into public.account_roles (user_id, role) values
    ('${first}', 'farmer'), ('${second}', 'farmer'), ('${shopkeeper}', 'shopkeeper');`);
  return db;
}

export async function asUser(db: PGlite, id: string | null, action: () => Promise<void>) {
  if (id) {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    await db.exec('set role authenticated');
  } else {
    await db.exec('set role anon');
  }
  try {
    await action();
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
}
