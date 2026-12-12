begin;

grant usage on schema extensions to anon, authenticated;

create function public.has_account_role(required_role public.account_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.account_roles r
    where r.user_id = (select auth.uid()) and r.role = required_role)
$$;
revoke all on function public.has_account_role(public.account_role) from public, anon, authenticated;
grant execute on function public.has_account_role(public.account_role) to authenticated;

create table public.farmer_profiles (
  id uuid primary key references public.account_roles(user_id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  district text not null check (char_length(trim(district)) between 2 and 100),
  tehsil text not null check (char_length(trim(tehsil)) between 2 and 100),
  village text not null check (char_length(trim(village)) between 2 and 100),
  contact_consent boolean not null default false,
  contact_phone text check (contact_phone ~ '^\+91[6-9][0-9]{9}$'),
  photo_path text check (photo_path is null or photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  check ((latitude is null) = (longitude is null))
);

create function public.set_farmer_contact()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.contact_phone := null;
  if new.contact_consent then
    select '+' || ltrim(u.phone, '+') into new.contact_phone
    from auth.users u where u.id = new.id and u.phone_confirmed_at is not null;
  end if;
  return new;
end
$$;
revoke all on function public.set_farmer_contact() from public, anon, authenticated;
create trigger farmer_contact before insert or update on public.farmer_profiles
  for each row execute function public.set_farmer_contact();

create table public.seed_listings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.farmer_profiles(id) on delete cascade,
  seed_name text not null check (char_length(trim(seed_name)) between 2 and 140),
  crop text not null check (char_length(trim(crop)) between 2 and 100),
  variety text not null check (char_length(trim(variety)) between 1 and 120),
  price numeric(12,2) not null check (price >= 0 and price != 'NaN'::numeric),
  price_unit text not null check (price_unit in ('kg','quintal','packet')),
  quantity numeric(12,2) not null check (quantity >= 0 and quantity != 'NaN'::numeric),
  quantity_unit text not null check (quantity_unit in ('kg','quintal','packet')),
  packet_weight_kg numeric(10,3) check (packet_weight_kg is null or (packet_weight_kg > 0 and packet_weight_kg != 'NaN'::numeric and price_unit = 'packet')),
  description text not null check (char_length(trim(description)) between 1 and 1500),
  district text not null check (char_length(trim(district)) between 2 and 100),
  tehsil text not null check (char_length(trim(tehsil)) between 2 and 100),
  village text not null check (char_length(trim(village)) between 2 and 100),
  status text not null default 'available' check (status in ('available','sold_out','archived')),
  photo_path text not null unique check (photo_path ~ ('^' || farmer_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  created_at timestamptz not null default now()
);

create index farmer_profile_district_idx on public.farmer_profiles (district, tehsil, village);
create index seed_farmer_idx on public.seed_listings (farmer_id, created_at desc);
create index seed_location_idx on public.seed_listings (district, tehsil, village) where status = 'available';
create index seed_name_trgm_idx on public.seed_listings using gin (seed_name extensions.gin_trgm_ops);
create index seeds_fulltext_idx on public.seed_listings using gin (to_tsvector('simple', seed_name || ' ' || crop || ' ' || variety));
create index seed_crop_trgm_idx on public.seed_listings using gin (crop extensions.gin_trgm_ops);

alter table public.farmer_profiles enable row level security;
alter table public.seed_listings enable row level security;
revoke all on public.farmer_profiles, public.seed_listings from public, anon, authenticated;
grant select on public.farmer_profiles, public.seed_listings to anon, authenticated;
grant insert, update on public.farmer_profiles to authenticated;
grant insert, update, delete on public.seed_listings to authenticated;

create policy farmer_public on public.farmer_profiles for select to anon, authenticated using (true);
create policy farmer_own_profile on public.farmer_profiles for all to authenticated
using (id = (select auth.uid()) and public.has_account_role('farmer'))
with check (id = (select auth.uid()) and public.has_account_role('farmer'));

create policy seeds_public on public.seed_listings for select to anon, authenticated using (status in ('available','sold_out'));
create policy seeds_owner on public.seed_listings for all to authenticated
using (farmer_id = (select auth.uid()) and public.has_account_role('farmer'))
with check (farmer_id = (select auth.uid()) and public.has_account_role('farmer'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seed-photos', 'seed-photos', false, 5242880, array['image/jpeg','image/png','image/webp']),
       ('farmer-photos', 'farmer-photos', false, 5242880, array['image/jpeg','image/png','image/webp']);

create policy seed_photo_public on storage.objects for select to anon, authenticated
using (bucket_id = 'seed-photos' and exists (
  select 1 from public.seed_listings s where s.photo_path = name
));
create policy farmer_photo_public on storage.objects for select to anon, authenticated
using (bucket_id = 'farmer-photos' and exists (
  select 1 from public.farmer_profiles f where f.photo_path = name
));
create policy farmer_owns_photo on storage.objects for select to authenticated
using (bucket_id in ('seed-photos','farmer-photos') and split_part(name, '/', 1) = (select auth.uid())::text);
create policy farmer_upload_photo on storage.objects for insert to authenticated
with check (bucket_id in ('seed-photos','farmer-photos') and split_part(name, '/', 1) = (select auth.uid())::text
  and public.has_account_role('farmer'));
create policy farmer_remove_unused_photo on storage.objects for delete to authenticated
using (bucket_id in ('seed-photos','farmer-photos') and split_part(name, '/', 1) = (select auth.uid())::text
  and public.has_account_role('farmer') and (
    (bucket_id = 'seed-photos' and not exists (select 1 from public.seed_listings s where s.photo_path = name))
    or (bucket_id = 'farmer-photos' and not exists (select 1 from public.farmer_profiles f where f.photo_path = name))
  ));

create table public.crop_aliases (
  alias text primary key,
  crop text not null
);
alter table public.crop_aliases enable row level security;
revoke all on public.crop_aliases from public, anon, authenticated;
grant select on public.crop_aliases to anon, authenticated;
create policy aliases_public on public.crop_aliases for select to anon, authenticated using (true);

insert into public.crop_aliases (alias,crop) values
  ('soybean','soybean'), ('soyabean','soybean'), ('soya','soybean'), ('soyabin','soybean'), ('सोयाबीन','soybean'),
  ('wheat','wheat'), ('gehu','wheat'), ('गेहूं','wheat'), ('गेहूँ','wheat'),
  ('gram','gram'), ('chana','gram'), ('चना','gram'),
  ('maize','maize'), ('makka','maize'), ('मक्का','maize'),
  ('mustard','mustard'), ('sarson','mustard'), ('सरसों','mustard'),
  ('paddy','paddy'), ('dhan','paddy'), ('धान','paddy'),
  ('cotton','cotton'), ('kapas','cotton'), ('कपास','cotton'),
  ('onion','onion'), ('pyaz','onion'), ('प्याज','onion'),
  ('garlic','garlic'), ('lahsun','garlic'), ('लहसुन','garlic');

create function public.search_seed_farmers(
  query text default '', district_filter text default '', tehsil_filter text default '',
  village_filter text default '', unit_filter text default '', availability_filter text default 'available',
  sort_by text default 'latest', page_number integer default 1,
  crop_filter text default '', variety_filter text default '', min_price numeric default null, max_price numeric default null
)
returns table (
  farmer_id uuid, full_name text, district text, tehsil text, village text,
  photo_path text, matching_count bigint, price numeric, price_unit text
)
language sql stable set search_path = ''
as $$
  with input as (select lower(trim(left(coalesce(query, ''), 100))) as q),
  matches as (
    select s.* from public.seed_listings s join public.farmer_profiles fp on fp.id = s.farmer_id cross join input i
    left join public.crop_aliases qa on qa.alias = i.q
    left join public.crop_aliases sa on sa.alias = lower(trim(s.crop))
    where s.status = case when availability_filter = 'sold_out' then 'sold_out' else 'available' end
      and (unit_filter = '' or s.price_unit = unit_filter)
      and (unit_filter = '' or min_price is null or s.price >= min_price)
      and (unit_filter = '' or max_price is null or s.price <= max_price)
      and (crop_filter = '' or lower(s.crop) = lower(trim(crop_filter)) or sa.crop = (select a.crop from public.crop_aliases a where a.alias = lower(trim(crop_filter))))
      and (variety_filter = '' or position(lower(trim(variety_filter)) in lower(s.variety)) > 0)
      and (district_filter = '' or lower(s.district) = lower(district_filter))
      and (tehsil_filter = '' or lower(s.tehsil) = lower(tehsil_filter))
      and (village_filter = '' or lower(s.village) = lower(village_filter))
      and (i.q = '' or position(i.q in lower(s.seed_name)) > 0 or position(i.q in lower(s.variety)) > 0
        or position(i.q in lower(s.crop)) > 0 or qa.crop = sa.crop
        or position(i.q in lower(fp.full_name)) > 0
        or to_tsvector('simple', s.seed_name || ' ' || s.crop || ' ' || s.variety) @@ websearch_to_tsquery('simple', i.q)
        or extensions.similarity(lower(s.seed_name), i.q) >= 0.45)
  ), grouped as (
    select m.farmer_id, count(*) as hits, max(m.created_at) as newest,
      case when count(distinct m.price_unit) = 1 then min(m.price) end as comparable_price,
      case when count(distinct m.price_unit) = 1 then min(m.price_unit) end as comparable_unit
    from matches m group by m.farmer_id
  )
  select p.id, p.full_name, p.district, p.tehsil, p.village, p.photo_path, g.hits,
    g.comparable_price, g.comparable_unit
  from grouped g join public.farmer_profiles p on p.id = g.farmer_id
  order by
    case when unit_filter != '' and sort_by = 'price_asc' then g.comparable_price end asc nulls last,
    case when unit_filter != '' and sort_by = 'price_desc' then g.comparable_price end desc nulls last,
    g.newest desc, p.id
  limit 21 offset greatest(0, least(coalesce(page_number, 1), 100000) - 1) * 20
$$;
revoke all on function public.search_seed_farmers(text,text,text,text,text,text,text,integer,text,text,numeric,numeric) from public, anon, authenticated;
grant execute on function public.search_seed_farmers(text,text,text,text,text,text,text,integer,text,text,numeric,numeric) to anon, authenticated;

commit;
