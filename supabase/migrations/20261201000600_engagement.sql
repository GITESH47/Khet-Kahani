begin;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null references public.account_roles(user_id) on delete cascade,
  farmer_id uuid references public.farmer_profiles(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text check (char_length(body) <= 1000),
  created_at timestamptz not null default now(),
  visible boolean not null default true,
  check (num_nonnulls(farmer_id, shop_id) = 1),
  check (reviewer_id is distinct from farmer_id and reviewer_id is distinct from shop_id),
  unique nulls not distinct (reviewer_id, farmer_id, shop_id)
);
create index reviews_farmer_idx on public.reviews (farmer_id, created_at desc) where visible;
create index reviews_shop_idx on public.reviews (shop_id, created_at desc) where visible;

create table public.favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.account_roles(user_id) on delete cascade,
  farmer_id uuid references public.farmer_profiles(id) on delete cascade,
  seed_id uuid references public.seed_listings(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(farmer_id, seed_id, shop_id) = 1),
  unique nulls not distinct (user_id, farmer_id, seed_id, shop_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.account_roles(user_id) on delete cascade,
  farmer_id uuid references public.farmer_profiles(id) on delete cascade,
  seed_id uuid references public.seed_listings(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete cascade,
  product_id uuid references public.shop_products(id) on delete cascade,
  review_id uuid references public.reviews(id) on delete cascade,
  reason text not null check (reason in ('fake','incorrect','spam','photo','fraud','prohibited','abuse')),
  details text check (char_length(details) <= 1000),
  status text not null default 'pending' check (status in ('pending','dismissed','resolved')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(farmer_id, seed_id, shop_id, product_id, review_id) = 1),
  unique nulls not distinct (reporter_id, farmer_id, seed_id, shop_id, product_id, review_id)
);
create index reports_status_idx on public.reports (status, created_at desc);

alter table public.reviews enable row level security;
alter table public.favourites enable row level security;
alter table public.reports enable row level security;
revoke all on public.reviews, public.favourites, public.reports from public, anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert (reviewer_id, farmer_id, shop_id, rating, body), update (rating, body) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;
grant select, insert, delete on public.favourites to authenticated;
grant select, insert (reporter_id, farmer_id, seed_id, shop_id, product_id, review_id, reason, details) on public.reports to authenticated;

create policy reviews_public_read on public.reviews for select to anon, authenticated using (visible);
create policy reviews_owner_read on public.reviews for select to authenticated
  using (reviewer_id = (select auth.uid()) or (select public.is_admin()));
create policy reviews_owner_create on public.reviews for insert to authenticated
  with check (reviewer_id = (select auth.uid()));
create policy reviews_owner_update on public.reviews for update to authenticated
  using (reviewer_id = (select auth.uid())) with check (reviewer_id = (select auth.uid()));
create policy reviews_owner_delete on public.reviews for delete to authenticated
  using (reviewer_id = (select auth.uid()));

create policy favourites_own on public.favourites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy reports_owner_read on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy reports_owner_create on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

create function public.limit_engagement_post()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  recent bigint;
begin
  if tg_table_name = 'reviews' then
    actor := new.reviewer_id;
    perform pg_advisory_xact_lock(hashtextextended(actor::text || ':review', 0));
    select count(*) into recent from public.reviews
      where reviewer_id = actor and created_at >= now() - interval '24 hours';
  else
    actor := new.reporter_id;
    perform pg_advisory_xact_lock(hashtextextended(actor::text || ':report', 0));
    select count(*) into recent from public.reports
      where reporter_id = actor and created_at >= now() - interval '24 hours';
  end if;
  if recent >= 20 then raise exception 'Daily limit reached' using errcode = 'P0001'; end if;
  return new;
end
$$;
revoke all on function public.limit_engagement_post() from public, anon, authenticated;

create trigger limit_review_create before insert on public.reviews for each row execute function public.limit_engagement_post();
create trigger limit_report_create before insert on public.reports for each row execute function public.limit_engagement_post();

commit;
