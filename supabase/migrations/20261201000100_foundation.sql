begin;

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.account_role as enum ('farmer', 'shopkeeper', 'admin');

create table public.account_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.account_role not null,
  created_at timestamptz not null default now()
);

alter table public.account_roles enable row level security;
revoke all on public.account_roles from public, anon, authenticated, service_role;
grant select on public.account_roles to authenticated;
grant select, insert on public.account_roles to service_role;

create policy read_own_role on public.account_roles
  for select to authenticated
  using ((select auth.uid()) = user_id);

commit;

