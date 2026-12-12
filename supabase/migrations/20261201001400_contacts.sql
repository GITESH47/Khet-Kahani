begin;
create table public.site_contacts (
  id boolean primary key default true check (id),
  settings jsonb not null check (
    jsonb_typeof(settings) = 'object'
    and coalesce(settings->>'founder_phone','') ~ '^\+91[6-9][0-9]{9}$'
    and coalesce(settings->>'cofounder_phone','') ~ '^\+91[6-9][0-9]{9}$'
    and coalesce(settings->>'founder_whatsapp','') ~ '^\+91[6-9][0-9]{9}$'
    and coalesce(settings->>'cofounder_whatsapp','') ~ '^\+91[6-9][0-9]{9}$'
    and coalesce(settings->>'community_url','') ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{16,80}$'
    and coalesce(settings->>'instagram_username','') ~ '^[A-Za-z0-9_.]{1,30}$'
    and (settings->>'instagram_url' in ('https://www.instagram.com/' || (settings->>'instagram_username') || '/', 'https://instagram.com/' || (settings->>'instagram_username') || '/')) is true
    and coalesce(jsonb_typeof(settings->'floating'),'') = 'boolean'
    and coalesce(length(trim(settings->>'heading_hi')),0) between 1 and 180
    and coalesce(length(trim(settings->>'heading_en')),0) between 1 and 180
    and coalesce(length(trim(settings->>'description_hi')),0) between 1 and 450
    and coalesce(length(trim(settings->>'description_en')),0) between 1 and 450
  )
);
insert into public.site_contacts(settings) values ('{"founder_phone":"+919203705045","cofounder_phone":"+919644705045","founder_whatsapp":"+919203705045","cofounder_whatsapp":"+919644705045","community_url":"https://chat.whatsapp.com/FaPEi26RqE777LIX88F3pj","instagram_url":"https://www.instagram.com/khet_kahani/","instagram_username":"khet_kahani","heading_hi":"खेत कहानी किसान समुदाय से जुड़ें","heading_en":"Join the Khet Kahani Farmer Community","description_hi":"मंडी भाव और खेती से जुड़ी जानकारी के लिए हमारे व्हाट्सऐप समुदाय से जुड़ें।","description_en":"Connect with our farming community and stay updated with mandi rates and agricultural information.","floating":true}');
alter table public.site_contacts enable row level security;
revoke all on public.site_contacts from public, anon, authenticated;
grant select on public.site_contacts to anon, authenticated;
create policy public_contacts on public.site_contacts for select to anon, authenticated using (true);
create function public.admin_save_contacts(input jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  update public.site_contacts set settings = (
    select jsonb_object_agg(key, value) from jsonb_each(input)
    where key in ('founder_phone','cofounder_phone','founder_whatsapp','cofounder_whatsapp','community_url','instagram_url','instagram_username','heading_hi','heading_en','description_hi','description_en','floating')
  ) where id;
  insert into public.admin_audit_logs(admin_id,action,target_kind,target_id)
  values (auth.uid(),'brand','site','00000000-0000-0000-0000-000000000001');
end;
$$;
revoke all on function public.admin_save_contacts(jsonb) from public,anon,authenticated;
grant execute on function public.admin_save_contacts(jsonb) to authenticated;
commit;
