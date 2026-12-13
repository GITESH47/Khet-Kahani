import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function openDatabase(directory) {
  const db = new PGlite(join(directory, 'postgres'), { extensions: { pg_trgm } });
  await db.exec(`
    create table if not exists local_migrations (name text primary key);
    do $$ begin
      if to_regrole('anon') is null then create role anon; end if;
      if to_regrole('authenticated') is null then create role authenticated; end if;
      if to_regrole('service_role') is null then create role service_role bypassrls; end if;
    end $$;
    create schema if not exists auth;
    create table if not exists auth.users (
      id uuid primary key, email text unique not null, password_hash text not null,
      phone_confirmed_at timestamptz, phone text, raw_app_meta_data jsonb not null,
      raw_user_meta_data jsonb not null, created_at timestamptz not null default now()
    );
    create table if not exists auth.sessions (
      id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
      created_at timestamptz not null default clock_timestamp(), refresh_hash text unique not null,
      expires_at timestamptz not null default now() + interval '30 days'
    );
    create or replace function auth.jwt() returns jsonb language sql stable
      as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
    create or replace function auth.uid() returns uuid language sql stable
      as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth to anon,authenticated,service_role;
    create schema if not exists storage;
    create table if not exists storage.buckets (
      id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]
    );
    create table if not exists storage.objects (
      bucket_id text references storage.buckets(id), name text not null, mime text not null,
      contents bytea not null, primary key(bucket_id,name)
    );
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select on storage.buckets,storage.objects to anon,authenticated,service_role;
    grant insert,delete on storage.objects to authenticated,service_role;
  `);
  const applied = new Set((await db.query('select name from local_migrations')).rows.map(({ name }) => name));
  const folder = join(process.cwd(), 'supabase', 'migrations');
  for (const name of (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort()) {
    if (applied.has(name)) continue;
    const sql = (await readFile(join(folder, name), 'utf8')).replace(/^\s*begin;/i, '').replace(/commit;\s*$/i, '');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('insert into local_migrations(name) values ($1)', [name]);
    });
  }
  return db;
}

export function withRole(db, role, claims, operation) {
  if (!['anon','authenticated','service_role'].includes(role)) throw new Error('Invalid role');
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    if (claims) await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
    return operation(tx);
  });
}
