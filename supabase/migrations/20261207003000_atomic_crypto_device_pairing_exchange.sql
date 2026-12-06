create or replace function public.complete_crypto_device_pairing(
  p_challenge_id uuid,
  p_challenge_secret_hash text,
  p_credential_hash text,
  p_app_version text default null
)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid;
  v_device_name text;
  v_operating_system text;
  v_device_id uuid;
  v_now timestamptz := now();
begin
  if p_challenge_secret_hash is null or p_challenge_secret_hash !~ '^[0-9a-f]{64}$'
     or p_credential_hash is null or p_credential_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid pairing proof';
  end if;

  update public.crypto_device_pairing_challenges
  set status = 'consumed', consumed_at = v_now
  where id = p_challenge_id
    and challenge_secret_hash = p_challenge_secret_hash
    and status = 'approved'
    and expires_at > v_now
    and user_id is not null
  returning user_id, device_name, operating_system
  into v_user_id, v_device_name, v_operating_system;

  if v_user_id is null then
    raise exception 'Pairing challenge is invalid, expired, or already consumed';
  end if;

  insert into public.crypto_devices (
    user_id, device_name, operating_system, app_version,
    status, credential_hash, last_seen_at
  ) values (
    v_user_id, v_device_name, v_operating_system,
    case when p_app_version is null then null else left(p_app_version, 40) end,
    'paired', p_credential_hash, v_now
  )
  returning id into v_device_id;

  update public.crypto_device_pairing_challenges
  set device_id = v_device_id
  where id = p_challenge_id;

  return v_device_id;
end;
$$;

revoke all on function public.complete_crypto_device_pairing(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_crypto_device_pairing(uuid, text, text, text) to service_role;
