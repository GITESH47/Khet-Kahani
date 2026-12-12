begin;

drop policy if exists shop_photo_public on storage.objects;
create policy shop_photo_public on storage.objects for select to anon, authenticated
  using (bucket_id = 'shop-photos' and exists (
    select 1 from public.shops s where s.photo_path = storage.objects.name
  ));

drop policy if exists product_photo_public on storage.objects;
create policy product_photo_public on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-photos' and exists (
    select 1 from public.shop_products p where p.photo_path = storage.objects.name
  ));

drop policy if exists shopkeeper_remove_unused_photo on storage.objects;
create policy shopkeeper_remove_unused_photo on storage.objects for delete to authenticated
  using (bucket_id in ('shop-photos','product-photos')
    and split_part(storage.objects.name, '/', 1) = (select auth.uid())::text
    and public.has_account_role('shopkeeper') and (
      (bucket_id = 'shop-photos' and not exists (
        select 1 from public.shops s where s.photo_path = storage.objects.name
      ))
      or (bucket_id = 'product-photos' and not exists (
        select 1 from public.shop_products p where p.photo_path = storage.objects.name
      ))
    ));

commit;
