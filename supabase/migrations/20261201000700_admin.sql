begin;

create table public.account_suspensions (
  user_id uuid primary key references public.account_roles(user_id) on delete cascade,
  suspended_at timestamptz not null default now()
);

create table public.moderated_targets (
  kind text not null check (kind in ('farmer','seed','shop','product','review')),
  target_id uuid not null,
  hidden_at timestamptz not null default now(),
  primary key (kind, target_id)
);

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references public.account_roles(user_id) on delete set null,
  action text not null,
  target_kind text not null,
  target_id uuid not null,
  created_at timestamptz not null default now()
);

alter table public.account_suspensions enable row level security;
alter table public.moderated_targets enable row level security;
alter table public.admin_audit_logs enable row level security;
revoke all on public.account_suspensions, public.moderated_targets, public.admin_audit_logs from public, anon, authenticated;
grant select on public.admin_audit_logs to authenticated;
create policy audit_admin_read on public.admin_audit_logs for select to authenticated
  using ((select public.is_admin()));

create function public.account_is_suspended(identity uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.account_suspensions s where s.user_id = identity)
$$;
revoke all on function public.account_is_suspended(uuid) from public, anon, authenticated;
grant execute on function public.account_is_suspended(uuid) to authenticated;

create or replace function public.has_account_role(required_role public.account_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.account_roles r
    where r.user_id = (select auth.uid()) and r.role = required_role
      and not public.account_is_suspended(r.user_id))
$$;

create function public.marketplace_visible(resource_kind text, resource uuid, owner_id uuid,
  parent_kind text default null, parent_id uuid default null)
returns boolean language sql stable security definer set search_path = ''
as $$
  select not public.account_is_suspended(owner_id)
    and not exists (select 1 from public.moderated_targets m
      where (m.kind = resource_kind and m.target_id = resource)
         or (m.kind = parent_kind and m.target_id = parent_id))
$$;
revoke all on function public.marketplace_visible(text,uuid,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.marketplace_visible(text,uuid,uuid,text,uuid) to anon, authenticated;

create policy farmer_visibility on public.farmer_profiles as restrictive for select to anon, authenticated
  using (public.marketplace_visible('farmer', id, id) or id = (select auth.uid()));
create policy seed_visibility on public.seed_listings as restrictive for select to anon, authenticated
  using (public.marketplace_visible('seed', id, farmer_id, 'farmer', farmer_id) or farmer_id = (select auth.uid()));
create policy shop_visibility on public.shops as restrictive for select to anon, authenticated
  using (public.marketplace_visible('shop', id, id) or id = (select auth.uid()));
create policy product_visibility on public.shop_products as restrictive for select to anon, authenticated
  using (public.marketplace_visible('product', id, shop_id, 'shop', shop_id) or shop_id = (select auth.uid()));
create policy review_visibility on public.reviews as restrictive for select to anon, authenticated
  using (public.marketplace_visible('review', id, reviewer_id) or reviewer_id = (select auth.uid()));

-- Search and media use public visibility even when the caller owns the listing.
create policy blocked_review_create on public.reviews as restrictive for insert to authenticated
  with check (not public.account_is_suspended((select auth.uid())));
create policy blocked_review_edit on public.reviews as restrictive for update to authenticated
  using (not public.account_is_suspended((select auth.uid())));
create policy blocked_report_create on public.reports as restrictive for insert to authenticated
  with check (not public.account_is_suspended((select auth.uid())));
create policy blocked_favourite_create on public.favourites as restrictive for insert to authenticated
  with check (not public.account_is_suspended((select auth.uid())));

create or replace function public.read_shop_owner(shop uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select owner_name from public.shops
  where id = shop and (id = (select auth.uid()) or (display_owner and public.marketplace_visible('shop', id, id)))
$$;

create function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'farmers', (select count(*) from public.account_roles where role = 'farmer'),
    'shopkeepers', (select count(*) from public.account_roles where role = 'shopkeeper'),
    'shops', (select count(*) from public.shops),
    'seeds', (select count(*) from public.seed_listings where status = 'available'
      and public.marketplace_visible('seed', id, farmer_id, 'farmer', farmer_id)),
    'products', (select count(*) from public.shop_products),
    'mandis', (select count(*) from public.mandis),
    'today', (select count(*) from public.mandi_rates where rate_date = public.mandi_today()),
    'reports', (select count(*) from public.reports where status = 'pending')
  );
end
$$;

create function public.admin_accounts(page_number integer default 1)
returns table(user_id uuid, role public.account_role, created_at timestamptz, suspended boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  return query select r.user_id, r.role, r.created_at, public.account_is_suspended(r.user_id)
  from public.account_roles r order by r.created_at desc, r.user_id
  limit 21 offset greatest(0, least(coalesce(page_number, 1), 100000) - 1) * 20;
end
$$;

create function public.admin_moderate(action text, resource_kind text, resource_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  target_table text;
  target_exists boolean;
  report_row public.reports%rowtype;
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  if resource_kind = 'account' and action in ('suspend','restore') then
    if not exists (select 1 from public.account_roles r where r.user_id = resource_id and r.role <> 'admin') then
      raise exception 'Account cannot be moderated' using errcode = '22023';
    end if;
    if action = 'suspend' then
      insert into public.account_suspensions (user_id) values (resource_id) on conflict do nothing;
    else
      delete from public.account_suspensions where user_id = resource_id;
    end if;
  elsif resource_kind = 'report' and action in ('dismiss','resolve') then
    select * into report_row from public.reports where id = resource_id and status = 'pending' for update;
    if not found then raise exception 'Report already processed' using errcode = '22023'; end if;
    update public.reports set status = case when action = 'dismiss' then 'dismissed' else 'resolved' end
      where id = resource_id;
  elsif action in ('hide','unhide') then
    target_table := case resource_kind
      when 'farmer' then 'farmer_profiles' when 'seed' then 'seed_listings' when 'shop' then 'shops'
      when 'product' then 'shop_products' when 'review' then 'reviews' end;
    if target_table is null then raise exception 'Unknown moderation target' using errcode = '22023'; end if;
    execute format('select exists (select 1 from public.%I where id = $1)', target_table)
      into target_exists using resource_id;
    if not target_exists then raise exception 'Target not found' using errcode = '22023'; end if;
    if action = 'hide' then
      insert into public.moderated_targets (kind, target_id) values (resource_kind, resource_id) on conflict do nothing;
    else
      delete from public.moderated_targets where kind = resource_kind and target_id = resource_id;
    end if;
  else
    raise exception 'Unsupported action' using errcode = '22023';
  end if;
  insert into public.admin_audit_logs (admin_id, action, target_kind, target_id)
    values (auth.uid(), action, resource_kind, resource_id);
end
$$;

revoke all on function public.admin_stats(), public.admin_accounts(integer), public.admin_moderate(text,text,uuid)
  from public, anon, authenticated;
grant execute on function public.admin_stats(), public.admin_accounts(integer), public.admin_moderate(text,text,uuid)
  to authenticated;

commit;
