begin;

create table public.shops (
  id uuid primary key references public.account_roles(user_id) on delete cascade,
  owner_name text not null check (char_length(trim(owner_name)) between 2 and 120),
  display_owner boolean not null default false,
  name text not null check (char_length(trim(name)) between 2 and 140),
  description text not null check (char_length(trim(description)) between 1 and 1500),
  address text not null check (char_length(trim(address)) between 2 and 400),
  district text not null check (char_length(trim(district)) between 2 and 100),
  tehsil text not null check (char_length(trim(tehsil)) between 2 and 100),
  village text not null check (char_length(trim(village)) between 2 and 100),
  pin text not null check (pin ~ '^[1-9][0-9]{5}$'),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  hours text check (char_length(hours) <= 100),
  contact_consent boolean not null default false,
  contact_phone text check (contact_phone ~ '^\+91[6-9][0-9]{9}$'),
  photo_path text not null unique check (photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  check ((latitude is null) = (longitude is null))
);

alter function public.set_farmer_contact() rename to set_verified_contact;
create trigger shop_contact before insert or update on public.shops
  for each row execute function public.set_verified_contact();

create table public.shop_products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 140),
  company text not null check (char_length(trim(company)) between 2 and 140),
  category text not null check (char_length(trim(category)) between 2 and 100),
  description text not null check (char_length(trim(description)) between 1 and 1500),
  price numeric(12,2) not null check (price >= 0 and price != 'NaN'::numeric),
  in_stock boolean not null default true,
  pack_size text check (char_length(pack_size) <= 100),
  price_unit text check (char_length(price_unit) <= 100),
  photo_path text not null unique check (photo_path ~ ('^' || shop_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  created_at timestamptz not null default now()
);
create index shops_location_idx on public.shops (district, tehsil, village);
create index shop_products_owner_idx on public.shop_products (shop_id, created_at desc);
create index product_fulltext_idx on public.shop_products using gin (to_tsvector('simple', name || ' ' || company || ' ' || category));
create index shop_products_name_idx on public.shop_products using gin (name extensions.gin_trgm_ops);

alter table public.shops enable row level security;
alter table public.shop_products enable row level security;
revoke all on public.shops, public.shop_products from public, anon, authenticated;
grant select (id, display_owner, name, description, address, district, tehsil, village, pin, latitude, longitude, hours,
  contact_consent, contact_phone, photo_path) on public.shops to anon, authenticated;
grant select, insert, update, delete on public.shop_products to authenticated;
grant select on public.shop_products to anon;
grant insert, update on public.shops to authenticated;

create policy shops_public on public.shops for select to anon, authenticated using (true);
create policy shop_owner on public.shops for all to authenticated
  using (id = (select auth.uid()) and public.has_account_role('shopkeeper'))
  with check (id = (select auth.uid()) and public.has_account_role('shopkeeper'));
create policy products_public on public.shop_products for select to anon, authenticated using (true);
create policy product_owner on public.shop_products for all to authenticated
  using (shop_id = (select auth.uid()) and public.has_account_role('shopkeeper'))
  with check (shop_id = (select auth.uid()) and public.has_account_role('shopkeeper'));

create function public.read_shop_owner(shop uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select owner_name from public.shops
  where id = shop and (display_owner or id = (select auth.uid()))
$$;
revoke all on function public.read_shop_owner(uuid) from public, anon, authenticated;
grant execute on function public.read_shop_owner(uuid) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-photos', 'shop-photos', false, 5242880, array['image/jpeg','image/png','image/webp']),
       ('product-photos', 'product-photos', false, 5242880, array['image/jpeg','image/png','image/webp']);

create policy shop_photo_public on storage.objects for select to anon, authenticated
using (bucket_id = 'shop-photos' and exists (select 1 from public.shops s where s.photo_path = name));
create policy product_photo_public on storage.objects for select to anon, authenticated
using (bucket_id = 'product-photos' and exists (select 1 from public.shop_products p where p.photo_path = name));
create policy shopkeeper_owns_photo on storage.objects for select to authenticated
using (bucket_id in ('shop-photos','product-photos') and split_part(name, '/', 1) = (select auth.uid())::text);
create policy shopkeeper_upload_photo on storage.objects for insert to authenticated
with check (bucket_id in ('shop-photos','product-photos') and split_part(name, '/', 1) = (select auth.uid())::text
  and public.has_account_role('shopkeeper'));
create policy shopkeeper_remove_unused_photo on storage.objects for delete to authenticated
using (bucket_id in ('shop-photos','product-photos') and split_part(name, '/', 1) = (select auth.uid())::text
  and public.has_account_role('shopkeeper') and (
    (bucket_id = 'shop-photos' and not exists (select 1 from public.shops s where s.photo_path = name))
    or (bucket_id = 'product-photos' and not exists (select 1 from public.shop_products p where p.photo_path = name))
  ));

create function public.search_shops(
  query text default '', district_filter text default '', tehsil_filter text default '',
  village_filter text default '', page_number integer default 1,
  near_latitude double precision default null, near_longitude double precision default null
)
returns table (
  id uuid, name text, address text, district text, tehsil text, village text, hours text,
  contact_phone text, product_count bigint, matching_count bigint, distance_km double precision
)
language sql stable set search_path = ''
as $$
  with input as (select lower(trim(left(coalesce(query, ''), 100))) as q)
  select s.id, s.name, s.address, s.district, s.tehsil, s.village, s.hours, s.contact_phone, products.total, products.matches,
    case when s.latitude is not null and s.longitude is not null
      and near_latitude between -90 and 90 and near_longitude between -180 and 180
    then 12742.0 * asin(sqrt(least(1.0,
      pow(sin(radians(s.latitude - near_latitude) / 2), 2)
      + cos(radians(s.latitude)) * cos(radians(near_latitude))
        * pow(sin(radians(s.longitude - near_longitude) / 2), 2)
    ))) end as distance_km
  from public.shops s cross join input i
  cross join lateral (
    select count(*) as total, count(*) filter (where
      i.q = '' or position(i.q in lower(p.name || ' ' || p.company || ' ' || p.category)) > 0
      or to_tsvector('simple', p.name || ' ' || p.company || ' ' || p.category) @@ websearch_to_tsquery('simple', i.q)
      or extensions.similarity(lower(p.name), i.q) >= 0.45
    ) as matches from public.shop_products p where p.shop_id = s.id
  ) products
  where (district_filter = '' or lower(s.district) = lower(district_filter))
    and (tehsil_filter = '' or lower(s.tehsil) = lower(tehsil_filter))
    and (village_filter = '' or lower(s.village) = lower(village_filter))
    and (i.q = '' or products.matches > 0 or position(i.q in lower(s.name || ' ' || s.district || ' ' || s.tehsil || ' ' || s.village)) > 0)
  order by distance_km asc nulls last, products.matches desc, s.name, s.id
  limit 21 offset greatest(0, least(coalesce(page_number, 1), 100000) - 1) * 20
$$;
revoke all on function public.search_shops(text,text,text,text,integer,double precision,double precision) from public, anon, authenticated;
grant execute on function public.search_shops(text,text,text,text,integer,double precision,double precision) to anon, authenticated;

commit;
