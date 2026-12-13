begin;

create table public.marketplace_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.account_roles(user_id) on delete cascade,
  seed_id uuid references public.seed_listings(id) on delete cascade,
  product_id uuid references public.shop_products(id) on delete cascade,
  photo_path text not null unique check (photo_path ~ ('^' || owner_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(seed_id, product_id) = 1)
);
create index marketplace_photos_seed_idx on public.marketplace_photos(seed_id, created_at);
create index marketplace_photos_product_idx on public.marketplace_photos(product_id, created_at);

alter table public.marketplace_photos enable row level security;
revoke all on public.marketplace_photos from public, anon, authenticated;
grant select on public.marketplace_photos to anon, authenticated;
grant insert (owner_id,seed_id,product_id,photo_path), delete on public.marketplace_photos to authenticated;
create policy gallery_public on public.marketplace_photos for select to anon, authenticated
  using (exists (select 1 from public.seed_listings s where s.id = seed_id and s.farmer_id = owner_id)
      or exists (select 1 from public.shop_products p where p.id = product_id and p.shop_id = owner_id));
create policy gallery_write on public.marketplace_photos for all to authenticated
  using (owner_id = (select auth.uid()) and (
    (seed_id is not null and public.has_account_role('farmer'))
    or (product_id is not null and public.has_account_role('shopkeeper'))
  ))
  with check (owner_id = (select auth.uid()) and (
    (public.has_account_role('farmer') and exists (select 1 from public.seed_listings s where s.id = seed_id and s.farmer_id = owner_id))
    or (public.has_account_role('shopkeeper') and exists (select 1 from public.shop_products p where p.id = product_id and p.shop_id = owner_id))
  ));

create policy gallery_storage_read on storage.objects for select to anon, authenticated
  using (bucket_id in ('seed-photos','product-photos') and exists (
    select 1 from public.marketplace_photos p where p.photo_path = name
      and ((bucket_id = 'seed-photos' and p.seed_id is not null) or (bucket_id = 'product-photos' and p.product_id is not null))
  ));
create policy gallery_storage_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id not in ('seed-photos','product-photos')
    or not exists (select 1 from public.marketplace_photos p where p.photo_path = name));

commit;
