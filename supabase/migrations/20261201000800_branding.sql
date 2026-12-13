begin;

create table public.site_branding (
  id boolean primary key default true check (id),
  tagline_hi text check (char_length(tagline_hi) <= 180),
  tagline_en text check (char_length(tagline_en) <= 180),
  founder_hi text check (char_length(founder_hi) <= 600),
  founder_en text check (char_length(founder_en) <= 600),
  cofounder_hi text check (char_length(cofounder_hi) <= 600),
  cofounder_en text check (char_length(cofounder_en) <= 600)
);
alter table public.site_branding enable row level security;
revoke all on public.site_branding from public, anon, authenticated;
grant select on public.site_branding to anon, authenticated;
create policy branding_public_read on public.site_branding for select to anon, authenticated using (true);

create function public.admin_save_branding(settings jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode = '42501'; end if;
  insert into public.site_branding (id, tagline_hi, tagline_en, founder_hi, founder_en, cofounder_hi, cofounder_en)
  values (true, settings->>'tagline_hi', settings->>'tagline_en', settings->>'founder_hi',
    settings->>'founder_en', settings->>'cofounder_hi', settings->>'cofounder_en')
  on conflict (id) do update set tagline_hi=excluded.tagline_hi, tagline_en=excluded.tagline_en,
    founder_hi=excluded.founder_hi, founder_en=excluded.founder_en,
    cofounder_hi=excluded.cofounder_hi, cofounder_en=excluded.cofounder_en;
  insert into public.admin_audit_logs (admin_id, action, target_kind, target_id)
  values (auth.uid(), 'brand', 'site', '00000000-0000-0000-0000-000000000001');
end
$$;
revoke all on function public.admin_save_branding(jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_branding(jsonb) to authenticated;

commit;
