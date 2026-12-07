-- Keep the rate-limit counter bounded so sustained abuse fails closed
-- without eventually turning the counter's CHECK constraint into a 500 error.
create or replace function public.consume_crypto_pairing_rate_limit(p_ip_hash text)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_count integer;
  v_now timestamptz := now();
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rate limit key';
  end if;

  insert into public.crypto_device_pairing_rate_limits (
    ip_hash, window_started_at, request_count, updated_at
  ) values (
    p_ip_hash, v_now, 1, v_now
  )
  on conflict (ip_hash) do update
  set
    window_started_at = case
      when public.crypto_device_pairing_rate_limits.window_started_at <= v_now - interval '10 minutes'
      then v_now
      else public.crypto_device_pairing_rate_limits.window_started_at
    end,
    request_count = case
      when public.crypto_device_pairing_rate_limits.window_started_at <= v_now - interval '10 minutes'
      then 1
      else least(public.crypto_device_pairing_rate_limits.request_count + 1, 100000)
    end,
    updated_at = v_now
  returning request_count into v_count;

  return v_count <= 5;
end;
$$;

revoke all on function public.consume_crypto_pairing_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_crypto_pairing_rate_limit(text) to service_role;
