begin;

create table public.engagement_submissions (
  user_id uuid not null references public.account_roles(user_id) on delete cascade,
  kind text not null check (kind in ('reviews','reports')),
  created_at timestamptz not null default now()
);
create index engagement_submissions_window_idx on public.engagement_submissions (user_id, kind, created_at);
alter table public.engagement_submissions enable row level security;
revoke all on public.engagement_submissions from public, anon, authenticated;

create or replace function public.limit_engagement_post()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  recent bigint;
begin
  if tg_table_name = 'reviews' then
    actor := new.reviewer_id;
  else
    actor := new.reporter_id;
  end if;
  if actor is distinct from auth.uid() and auth.uid() is not null then
    raise exception 'Submission identity must match the caller' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':' || tg_table_name, 0));
  delete from public.engagement_submissions
    where user_id = actor and kind = tg_table_name and created_at < now() - interval '24 hours';
  select count(*) into recent from public.engagement_submissions where user_id = actor and kind = tg_table_name;
  if recent >= 20 then raise exception 'Daily limit reached' using errcode = 'P0001'; end if;
  insert into public.engagement_submissions (user_id, kind) values (actor, tg_table_name);
  return new;
end
$$;

create or replace function public.marketplace_visible(resource_kind text, resource uuid, owner_id uuid,
  parent_kind text default null, parent_id uuid default null)
returns boolean language sql stable security definer set search_path = ''
as $$
  select not public.account_is_suspended(owner_id)
    and not public.account_is_suspended(parent_id)
    and not exists (select 1 from public.moderated_targets m
      where (m.kind = resource_kind and m.target_id = resource)
         or (m.kind = parent_kind and m.target_id = parent_id))
$$;

alter policy review_visibility on public.reviews
  using (public.marketplace_visible('review', id, reviewer_id,
    case when farmer_id is not null then 'farmer' else 'shop' end, coalesce(farmer_id, shop_id))
    or reviewer_id = (select auth.uid()));

create function public.audit_mandi_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and public.is_admin() then
    insert into public.admin_audit_logs (admin_id, action, target_kind, target_id)
    values (auth.uid(), lower(tg_op), case when tg_table_name = 'mandis' then 'mandi' else 'rate' end,
      case when tg_op = 'DELETE' then old.id else new.id end);
  end if;
  return null;
end
$$;
revoke all on function public.audit_mandi_change() from public, anon, authenticated;
create trigger audit_mandi after insert or update on public.mandis
  for each row execute function public.audit_mandi_change();
create trigger audit_mandi_rate after insert or update or delete on public.mandi_rates
  for each row execute function public.audit_mandi_change();

create function public.marketplace_rating_summary(farmer_ids uuid[], shop_ids uuid[])
returns table (target_id uuid, average_rating numeric, review_count bigint)
language sql stable set search_path = ''
as $$
  select coalesce(r.farmer_id, r.shop_id), round(avg(r.rating), 1), count(*)
  from public.reviews r
  where r.visible and (
    (cardinality(farmer_ids) <= 100 and r.farmer_id = any(farmer_ids))
    or (cardinality(shop_ids) <= 100 and r.shop_id = any(shop_ids))
  )
  group by r.farmer_id, r.shop_id
$$;
revoke all on function public.marketplace_rating_summary(uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.marketplace_rating_summary(uuid[], uuid[]) to anon, authenticated;

commit;
