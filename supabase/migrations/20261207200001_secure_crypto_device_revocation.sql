-- Device revocation is a one-way, owner-scoped state transition.
-- The trusted server must derive p_user_id from the authenticated session.
create or replace function public.revoke_crypto_device(
  p_device_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_rows integer := 0;
begin
  if p_device_id is null or p_user_id is null then
    raise exception 'Device and owner are required';
  end if;

  update public.crypto_devices
  set status = 'revoked',
      revoked_at = now(),
      credential_hash = null
  where id = p_device_id
    and user_id = p_user_id
    and status = 'paired'
    and revoked_at is null;

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

revoke all on function public.revoke_crypto_device(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_crypto_device(uuid, uuid) to service_role;

comment on function public.revoke_crypto_device(uuid, uuid) is
  'One-way owner-scoped device revocation. Service-role-only; caller must authenticate and derive owner ID server-side.';
