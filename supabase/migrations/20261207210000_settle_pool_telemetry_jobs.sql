-- Safely settle a leased telemetry job without writing provider data or member balances.
create or replace function public.settle_crypto_pool_telemetry_job(
  p_job_id uuid,
  p_attempt_count integer,
  p_outcome text,
  p_error_code text default null
)
returns table (
  job_id uuid,
  final_status text,
  next_attempt_at timestamptz,
  last_error_code text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_job public.crypto_pool_telemetry_jobs%rowtype;
  v_status text;
  v_next_attempt timestamptz;
  v_error text;
begin
  if p_job_id is null or p_attempt_count is null or p_attempt_count < 1 or p_attempt_count > 10 then
    raise exception 'invalid_job_attempt';
  end if;
  if p_outcome is null or p_outcome not in ('completed', 'retryable_failure', 'permanent_failure') then
    raise exception 'invalid_outcome';
  end if;
  if p_outcome <> 'completed' and (p_error_code is null or p_error_code not in (
    'provider_timeout', 'provider_unavailable', 'provider_rate_limited',
    'provider_response_invalid', 'provider_access_denied', 'internal_error'
  )) then
    raise exception 'invalid_error_code';
  end if;

  select * into v_job
  from public.crypto_pool_telemetry_jobs j
  where j.id = p_job_id
  for update;

  if not found or v_job.status <> 'processing'
     or v_job.attempt_count <> p_attempt_count
     or v_job.lease_until is null
     or v_job.lease_until < now() then
    raise exception 'job_lease_not_owned';
  end if;

  if not exists (
    select 1
    from public.crypto_member_pool_watchers w
    where w.id = v_job.watcher_id
      and w.user_id = v_job.user_id
      and w.provider = 'f2pool'
      and w.auto_sync_enabled = true
      and w.watcher_permission_level = 1
  ) then
    v_status := 'cancelled';
    v_error := 'member_consent_or_permission_revoked';
    v_next_attempt := null;
  elsif p_outcome = 'completed' then
    v_status := 'completed';
    v_error := null;
    v_next_attempt := null;
  elsif p_outcome = 'permanent_failure' or v_job.attempt_count >= 10 then
    v_status := 'failed';
    v_error := p_error_code;
    v_next_attempt := null;
  else
    v_status := 'pending';
    v_error := p_error_code;
    v_next_attempt := now() + case
      when v_job.attempt_count = 1 then interval '1 minute'
      when v_job.attempt_count = 2 then interval '5 minutes'
      when v_job.attempt_count = 3 then interval '15 minutes'
      when v_job.attempt_count <= 5 then interval '1 hour'
      else interval '6 hours'
    end;
  end if;

  update public.crypto_pool_telemetry_jobs j
  set status = v_status,
      next_attempt_at = coalesce(v_next_attempt, j.next_attempt_at),
      lease_until = null,
      last_error_code = v_error,
      updated_at = now()
  where j.id = v_job.id;

  return query select v_job.id, v_status, v_next_attempt, v_error;
end;
$$;

revoke all on function public.settle_crypto_pool_telemetry_job(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.settle_crypto_pool_telemetry_job(uuid, integer, text, text) to service_role;
comment on function public.settle_crypto_pool_telemetry_job(uuid, integer, text, text) is
  'Settles only a currently owned unexpired lease, rechecks permission-1 consent, and applies bounded retry backoff. Service role only; never writes snapshots or balances.';
