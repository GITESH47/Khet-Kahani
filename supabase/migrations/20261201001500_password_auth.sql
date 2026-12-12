begin;

create table public.admin_password_state (
  user_id uuid primary key references public.account_roles(user_id) on delete cascade,
  ready_at timestamptz
);
alter table public.admin_password_state enable row level security;
revoke all on public.admin_password_state from public,anon,authenticated,service_role;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.account_roles r
    join public.admin_password_state p on p.user_id=r.user_id
    join auth.sessions s on s.user_id=r.user_id and s.id::text=auth.jwt()->>'session_id'
    where r.user_id=auth.uid() and r.role='admin' and s.created_at > p.ready_at
  )
$$;

create function public.admin_password_pending() returns boolean
language sql stable security definer set search_path = ''
as $$
 select exists(select 1 from public.admin_password_state where user_id=auth.uid() and ready_at is null)
$$;

create function public.provision_password_account(identity uuid, requested_role public.account_role)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  app jsonb;
begin
  select raw_app_meta_data into app from auth.users where id=identity;
  if not found or requested_role is null or app->>'khet_kind' is distinct from requested_role::text then
    raise exception 'Invalid password account' using errcode='22023';
  end if;
  insert into public.account_roles(user_id, role) values(identity,requested_role);
  if requested_role='admin' then
    insert into public.admin_password_state(user_id) values(identity);
  else
    insert into public.account_policy_acceptance(user_id,policy_version) values(identity,'2026-12-01');
  end if;
end;
$$;

create function public.finish_admin_password_change(identity uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.admin_password_state set ready_at=clock_timestamp() where user_id=identity and ready_at is null;
  if not found then raise exception 'No pending administrator rotation' using errcode='22023'; end if;
end;
$$;

drop function public.register_account(public.account_role, boolean);

create or replace function public.set_verified_contact() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.contact_phone := null;
  if new.contact_consent then
    select coalesce(u.raw_app_meta_data->>'khet_phone', case when u.phone_confirmed_at is not null and u.phone is not null then '+' || ltrim(u.phone,'+') end)
      into new.contact_phone from auth.users u where u.id=new.id;
  end if;
  return new;
end;
$$;

create table public.password_attempts (
  kind text not null,
  attempt_key text not null,
  started_at timestamptz not null default now(),
  attempts integer not null default 1,
  primary key(kind,attempt_key)
);
alter table public.password_attempts enable row level security;
revoke all on public.password_attempts from public,anon,authenticated,service_role;

create function public.take_password_attempt(flow text, hashed_key text, max_attempts integer, window_seconds integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  total integer;
begin
  if flow not in ('login','register','captcha','admin') or hashed_key !~ '^[0-9a-f]{64}$'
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

revoke all on function public.admin_password_pending(), public.provision_password_account(uuid,public.account_role),
 public.finish_admin_password_change(uuid), public.take_password_attempt(text,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.admin_password_pending() to authenticated;
grant execute on function public.provision_password_account(uuid,public.account_role), public.finish_admin_password_change(uuid),
 public.take_password_attempt(text,text,integer,integer) to service_role;
commit;
