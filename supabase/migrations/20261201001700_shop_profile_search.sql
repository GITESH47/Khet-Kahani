begin;

alter table public.shops
  alter column tehsil drop not null,
  alter column village drop not null,
  alter column pin drop not null,
  add column website_url text check (website_url is null or (char_length(website_url) <= 2048 and website_url ~* '^https?://[^/ ]+'));

grant select (website_url) on public.shops to anon, authenticated;

drop function public.search_shops(text, text, text, text, integer, double precision, double precision);
create function public.search_shops(
  query text default '', district_filter text default '', tehsil_filter text default '',
  village_filter text default '', page_number integer default 1,
  near_latitude double precision default null, near_longitude double precision default null
)
returns table (
  id uuid, name text, address text, district text, tehsil text, village text, pin text,
  hours text, website_url text, contact_phone text,
  product_id uuid, product_name text, product_company text, product_category text,
  product_price numeric, product_price_unit text, product_pack_size text,
  product_in_stock boolean, product_photo_path text,
  product_count bigint, matching_count bigint, distance_km double precision
)
language sql stable set search_path = ''
as $$
  with input as (select lower(trim(left(coalesce(query, ''), 100))) as q)
  select s.id, s.name, s.address, s.district, s.tehsil, s.village, s.pin, s.hours, s.website_url,
    s.contact_phone, featured.id, featured.name, featured.company, featured.category,
    featured.price, featured.price_unit, featured.pack_size, featured.in_stock, featured.photo_path,
    products.total, products.matches,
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
  left join lateral (
    select p.id, p.name, p.company, p.category, p.price, p.price_unit, p.pack_size, p.in_stock, p.photo_path
    from public.shop_products p
    where p.shop_id = s.id and (i.q = '' or
      position(i.q in lower(p.name || ' ' || p.company || ' ' || p.category)) > 0
      or to_tsvector('simple', p.name || ' ' || p.company || ' ' || p.category) @@ websearch_to_tsquery('simple', i.q)
      or extensions.similarity(lower(p.name), i.q) >= 0.45)
    order by p.in_stock desc, p.created_at desc, p.id
    limit 1
  ) featured on true
  where (district_filter = '' or lower(s.district) = lower(district_filter))
    and (tehsil_filter = '' or lower(coalesce(s.tehsil, '')) = lower(tehsil_filter))
    and (village_filter = '' or lower(coalesce(s.village, '')) = lower(village_filter))
    and (i.q = '' or products.matches > 0 or position(i.q in lower(s.name || ' ' || s.district || ' ' || coalesce(s.tehsil, '') || ' ' || coalesce(s.village, ''))) > 0)
  order by distance_km asc nulls last, products.matches desc, s.name, s.id
  limit 21 offset greatest(0, least(coalesce(page_number, 1), 100000) - 1) * 20
$$;

revoke all on function public.search_shops(text, text, text, text, integer, double precision, double precision) from public, anon, authenticated;
grant execute on function public.search_shops(text, text, text, text, integer, double precision, double precision) to anon, authenticated;

commit;
