begin;

-- Service-only, idempotent finalization for the two hosted administrator aliases.
-- A NULL lookup is a side-effect-free readiness check used before creating Auth users.
create function public.provision_hosted_admin(requested_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  identity uuid;
  app jsonb;
  confirmed_at timestamptz;
  assigned_role public.account_role;
begin
  if requested_email is null or lower(btrim(requested_email)) not in (
    'admin-gitesh_admin@accounts.khet-kahani.invalid',
    'admin-ritesh_admin@accounts.khet-kahani.invalid'
  ) then
    raise exception 'Invalid hosted administrator' using errcode = '22023';
  end if;

  select u.id, u.raw_app_meta_data, u.email_confirmed_at
    into identity, app, confirmed_at
    from auth.users as u
    where lower(u.email) = lower(btrim(requested_email));

  if not found then
    return 'missing';
  end if;

  if confirmed_at is null or app->>'khet_kind' is distinct from 'admin' then
    raise exception 'Hosted administrator identity is not eligible' using errcode = '22023';
  end if;

  insert into public.account_roles(user_id, role)
    values (identity, 'admin')
    on conflict (user_id) do nothing;

  select role into assigned_role
    from public.account_roles
    where user_id = identity;

  if assigned_role is distinct from 'admin'::public.account_role then
    raise exception 'Hosted administrator has a different role' using errcode = '23514';
  end if;

  -- Preserve an existing ready_at value: retries must not reset a password rotation.
  insert into public.admin_password_state(user_id)
    values (identity)
    on conflict (user_id) do nothing;

  return 'ready';
end;
$$;

revoke all on function public.provision_hosted_admin(text) from public, anon, authenticated, service_role;
grant execute on function public.provision_hosted_admin(text) to service_role;

commit;
