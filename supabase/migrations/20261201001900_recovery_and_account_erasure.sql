begin;

create table public.account_recovery_codes (
  user_id uuid primary key references public.account_roles(user_id) on delete cascade,
  recovery_hash text not null check (recovery_hash ~ '^[0-9a-f]{64}$'),
  claim_id uuid,
  claim_until timestamptz,
  updated_at timestamptz not null default now(),
  check ((claim_id is null) = (claim_until is null))
);
alter table public.account_recovery_codes enable row level security;
revoke all on public.account_recovery_codes from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.account_recovery_codes to service_role;

grant select (id, photo_path) on public.farmer_profiles, public.shops to service_role;
grant select (farmer_id, photo_path) on public.seed_listings to service_role;
grant select (shop_id, photo_path) on public.shop_products to service_role;
grant select (owner_id, photo_path) on public.marketplace_photos to service_role;

create function public.claim_account_recovery(identity_email text, supplied_hash text, claim_token uuid)
returns uuid language sql security definer set search_path = ''
as $$
  update public.account_recovery_codes c
    set claim_id = claim_token, claim_until = clock_timestamp() + interval '5 minutes'
  from auth.users u join public.account_roles r on r.user_id = u.id
  where c.user_id = u.id and r.role in ('farmer', 'shopkeeper')
    and lower(u.email) = lower(left(coalesce(identity_email, ''), 254))
    and c.recovery_hash = supplied_hash and supplied_hash ~ '^[0-9a-f]{64}$'
    and (c.claim_until is null or c.claim_until < clock_timestamp())
  returning c.user_id
$$;

create function public.finish_account_recovery(identity uuid, claim_token uuid, completed boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if completed then
    delete from public.account_recovery_codes
      where user_id = identity and claim_id = claim_token and claim_until > clock_timestamp();
  else
    update public.account_recovery_codes set claim_id = null, claim_until = null
      where user_id = identity and claim_id = claim_token;
  end if;
  return found;
end;
$$;

create function public.revoke_account_sessions(identity uuid)
returns void language sql security definer set search_path = ''
as $$ delete from auth.sessions where user_id = identity $$;

create function public.admin_record_account_deletion(identity uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.account_roles where user_id = identity and role in ('farmer', 'shopkeeper')) then
    raise exception 'Account cannot be deleted' using errcode = '22023';
  end if;
  insert into public.admin_audit_logs (admin_id, action, target_kind, target_id)
    values (auth.uid(), 'delete', 'account', identity);
end;
$$;

revoke all on function public.claim_account_recovery(text, text, uuid),
  public.finish_account_recovery(uuid, uuid, boolean), public.revoke_account_sessions(uuid),
  public.admin_record_account_deletion(uuid) from public, anon, authenticated, service_role;
grant execute on function public.claim_account_recovery(text, text, uuid),
  public.finish_account_recovery(uuid, uuid, boolean), public.revoke_account_sessions(uuid) to service_role;
grant execute on function public.admin_record_account_deletion(uuid) to authenticated;

create or replace function public.take_password_attempt(flow text, hashed_key text, max_attempts integer, window_seconds integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  total integer;
begin
  if flow not in ('login','register','captcha','admin','recovery','delete') or hashed_key !~ '^[0-9a-f]{64}$'
      or max_attempts not between 1 and 30 or window_seconds not between 60 and 3600 then return false; end if;
  delete from public.password_attempts where started_at < now() - interval '2 hours';
  insert into public.password_attempts as p(kind,attempt_key) values(flow,hashed_key)
  on conflict (kind,attempt_key) do update set
    attempts = case when p.started_at <= now()-make_interval(secs=>window_seconds) then 1 else least(p.attempts + 1,max_attempts+1) end,
    started_at = case when p.started_at <= now()-make_interval(secs=>window_seconds) then now() else p.started_at end
  returning attempts into total;
  return total <= max_attempts;
end;
$$;

commit;
