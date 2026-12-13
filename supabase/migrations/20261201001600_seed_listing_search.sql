begin;

create function public.search_seed_listings(
  crop_filter text default '', variety_filter text default '', district_filter text default '', page_number integer default 1
)
returns table (
  seed_id uuid, farmer_id uuid, farmer_name text, crop text, variety text,
  price numeric, price_unit text, quantity numeric, quantity_unit text,
  district text, tehsil text, village text, seed_photo_path text,
  contact_phone text, farmer_photo_path text
)
language sql stable set search_path = ''
as $$
  with filters as (
    select lower(trim(left(coalesce(crop_filter, ''), 100))) as crop,
      lower(trim(left(coalesce(variety_filter, ''), 120))) as variety,
      lower(trim(left(coalesce(district_filter, ''), 100))) as district
  ),
  crop_matches as (
    select s.* from public.seed_listings s
    join public.farmer_profiles f on f.id = s.farmer_id
    cross join filters x
    left join public.crop_aliases query_alias on query_alias.alias = x.crop
    left join public.crop_aliases seed_alias on seed_alias.alias = lower(trim(s.crop))
    where s.status = 'available'
      and (x.crop = '' or lower(trim(s.crop)) = x.crop or query_alias.crop = seed_alias.crop)
      and (x.variety = '' or position(x.variety in lower(s.variety)) > 0)
      and (x.district = '' or lower(s.district) = x.district)
  )
  select s.id, f.id, f.full_name, s.crop, s.variety, s.price, s.price_unit,
    s.quantity, s.quantity_unit, s.district, s.tehsil, s.village, s.photo_path,
    f.contact_phone, f.photo_path
  from crop_matches s
  join public.farmer_profiles f on f.id = s.farmer_id
  order by s.created_at desc, s.id
  limit 21 offset greatest(0, least(coalesce(page_number, 1), 100000) - 1) * 20
$$;

revoke all on function public.search_seed_listings(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.search_seed_listings(text, text, text, integer) to anon, authenticated;

commit;
