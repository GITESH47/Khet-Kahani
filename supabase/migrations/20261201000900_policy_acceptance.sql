begin;

create table public.account_policy_acceptance (
  user_id uuid primary key references public.account_roles(user_id) on delete cascade,
  policy_version text not null check (policy_version = '2026-12-01'),
  accepted_at timestamptz not null default now()
);
alter table public.account_policy_acceptance enable row level security;
revoke all on public.account_policy_acceptance from public, anon, authenticated;

drop function public.register_account(public.account_role);
create function public.register_account(requested_role public.account_role, policy_accepted boolean)
returns public.account_role
language plpgsql security definer set search_path = ''
as $$
declare
  identity uuid := auth.uid();
  assigned_role public.account_role;
begin
  if requested_role is null or requested_role = 'admin' or policy_accepted is distinct from true then
    raise exception 'Valid role and policy acceptance are required' using errcode = '22023';
  end if;
  if identity is null or public.account_is_suspended(identity) or not exists (
    select 1 from auth.users u where u.id = identity and u.phone_confirmed_at is not null
  ) then
    raise exception 'Verified account required' using errcode = '42501';
  end if;

  insert into public.account_roles (user_id, role) values (identity, requested_role)
  on conflict (user_id) do nothing;
  select role into assigned_role from public.account_roles where user_id = identity;
  if assigned_role = requested_role then
    insert into public.account_policy_acceptance (user_id, policy_version)
      values (identity, '2026-12-01') on conflict (user_id) do nothing;
  end if;
  return assigned_role;
end
$$;
revoke all on function public.register_account(public.account_role, boolean) from public, anon, authenticated;
grant execute on function public.register_account(public.account_role, boolean) to authenticated;

commit;
