begin;

create function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.account_roles r
    where r.user_id = (select auth.uid()) and r.role = 'admin')
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

create function public.mandi_today()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create table public.mandis (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 140),
  hindi_name text check (char_length(trim(hindi_name)) between 2 and 140),
  english_name text check (char_length(trim(english_name)) between 2 and 140),
  district text not null check (char_length(trim(district)) between 2 and 100),
  address text check (char_length(address) <= 400),
  active boolean not null default true
);

create table public.mandi_rates (
  id uuid primary key default gen_random_uuid(),
  mandi_id uuid not null references public.mandis(id) on delete restrict,
  rate_date date not null,
  photo_path text not null unique check (photo_path ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
  updated_at timestamptz not null default now(),
  unique (mandi_id, rate_date)
);

create index mandi_rates_expiration_idx on public.mandi_rates (rate_date);
create index mandis_district_idx on public.mandis (district);

alter table public.mandis enable row level security;
alter table public.mandi_rates enable row level security;
revoke all on public.mandis, public.mandi_rates from public, anon, authenticated;
grant select on public.mandis, public.mandi_rates to anon, authenticated;
grant insert, update on public.mandis, public.mandi_rates to authenticated;
grant delete on public.mandi_rates to authenticated;

create policy mandis_public on public.mandis for select to anon, authenticated using (active);
create policy mandi_rates_public on public.mandi_rates for select to anon, authenticated
  using (
    rate_date between (select public.mandi_today()) - 29 and (select public.mandi_today())
    and exists (select 1 from public.mandis m where m.id = mandi_id and m.active)
  );
create policy mandis_admin on public.mandis for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy mandi_rates_admin on public.mandi_rates for all to authenticated
  using ((select public.is_admin()))
  with check (
    (select public.is_admin())
    and rate_date between (select public.mandi_today()) - 29 and (select public.mandi_today())
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mandi-photos', 'mandi-photos', false, 5242880, array['image/jpeg','image/png','image/webp']);

create policy mandi_photos_visible on storage.objects for select to anon, authenticated
  using (bucket_id = 'mandi-photos' and exists (
    select 1 from public.mandi_rates r where r.photo_path = name
  ));
create policy mandi_photos_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'mandi-photos' and (select public.is_admin()));
create policy mandi_photos_admin_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'mandi-photos' and (select public.is_admin()));
create policy mandi_photos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'mandi-photos' and (select public.is_admin())
    and not exists (select 1 from public.mandi_rates r where r.photo_path = name));

create table public.mandi_photo_cleanup (
  photo_path text primary key,
  queued_at timestamptz not null default now()
);

alter table public.mandi_photo_cleanup enable row level security;
revoke all on public.mandi_photo_cleanup from public, anon, authenticated, service_role;
grant select, delete on public.mandi_photo_cleanup to service_role;

create function public.enqueue_mandi_photo_cleanup()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or old.photo_path is distinct from new.photo_path then
    insert into public.mandi_photo_cleanup (photo_path)
    values (old.photo_path) on conflict do nothing;
  end if;
  return null;
end
$$;
revoke all on function public.enqueue_mandi_photo_cleanup() from public, anon, authenticated;
create trigger preserve_cleanup_on_rate_change
  after update of photo_path or delete on public.mandi_rates
  for each row execute function public.enqueue_mandi_photo_cleanup();

create function public.expire_mandi_rates()
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare deleted bigint;
begin
  delete from public.mandi_rates where rate_date < public.mandi_today() - 29;
  get diagnostics deleted = row_count;
  return deleted;
end
$$;
revoke all on function public.expire_mandi_rates() from public, anon, authenticated;
grant execute on function public.expire_mandi_rates() to service_role;

commit;
