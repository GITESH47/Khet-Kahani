begin;

create or replace function public.register_account(requested_role public.account_role)
returns public.account_role
language plpgsql security definer
set search_path = ''
as $$
declare
  identity uuid := auth.uid();
  assigned_role public.account_role;
begin
  if requested_role is null or requested_role = 'admin' then
    raise exception 'Invalid public account role' using errcode = '22023';
  end if;
  if identity is null or not exists (
    select 1 from auth.users u
    where u.id = identity and u.phone_confirmed_at is not null
  ) then
    raise exception 'Phone verification required' using errcode = '42501';
  end if;

  insert into public.account_roles (user_id, role)
  values (identity, requested_role)
  on conflict (user_id) do nothing;

  select role into assigned_role from public.account_roles where user_id = identity;
  return assigned_role;
end;
$$;

revoke all on function public.register_account(public.account_role) from public, anon, authenticated;
grant execute on function public.register_account(public.account_role) to authenticated;

commit;
