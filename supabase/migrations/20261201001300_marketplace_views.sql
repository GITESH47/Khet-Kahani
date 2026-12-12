begin;

create table public.marketplace_views (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.account_roles(user_id) on delete cascade,
  farmer_id uuid unique references public.farmer_profiles(id) on delete cascade,
  seed_id uuid unique references public.seed_listings(id) on delete cascade,
  shop_id uuid unique references public.shops(id) on delete cascade,
  impressions bigint not null default 1 check (impressions > 0),
  check (num_nonnulls(farmer_id, seed_id, shop_id) = 1)
);
create index marketplace_views_owner_idx on public.marketplace_views(owner_id);

alter table public.marketplace_views enable row level security;
revoke all on public.marketplace_views from public, anon, authenticated;
grant select on public.marketplace_views to authenticated;
create policy owned_marketplace_views on public.marketplace_views for select to authenticated
  using (owner_id = (select auth.uid()));

create function public.record_marketplace_view(resource_kind text, resource_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  owner uuid;
begin
  if resource_kind = 'farmer' then
    select f.id into owner from public.farmer_profiles f
      where f.id = resource_id and public.marketplace_visible('farmer', f.id, f.id);
    if owner is null then return; end if;
    insert into public.marketplace_views (owner_id, farmer_id) values (owner, resource_id)
      on conflict (farmer_id) do update set impressions = public.marketplace_views.impressions + 1;
  elsif resource_kind = 'seed' then
    select s.farmer_id into owner from public.seed_listings s where s.id = resource_id
      and s.status in ('available','sold_out') and public.marketplace_visible('seed', s.id, s.farmer_id, 'farmer', s.farmer_id);
    if owner is null then return; end if;
    insert into public.marketplace_views (owner_id, seed_id) values (owner, resource_id)
      on conflict (seed_id) do update set impressions = public.marketplace_views.impressions + 1;
  elsif resource_kind = 'shop' then
    select s.id into owner from public.shops s
      where s.id = resource_id and public.marketplace_visible('shop', s.id, s.id);
    if owner is null then return; end if;
    insert into public.marketplace_views (owner_id, shop_id) values (owner, resource_id)
      on conflict (shop_id) do update set impressions = public.marketplace_views.impressions + 1;
  end if;
end
$$;
revoke all on function public.record_marketplace_view(text,uuid) from public, anon, authenticated;
grant execute on function public.record_marketplace_view(text,uuid) to anon, authenticated;

commit;
