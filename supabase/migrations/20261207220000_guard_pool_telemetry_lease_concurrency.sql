-- Prevent concurrent leases for the same watcher and retire exhausted leases.
create or replace function public.claim_crypto_pool_telemetry_jobs(
  p_limit integer default 10,
  p_lease_seconds integer default 120
)
returns table (
  job_id uuid,
  watcher_id uuid,
  user_id uuid,
  attempt_count integer,
  lease_until timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_limit is null or p_limit < 1 or p_limit > 25 then
    raise exception 'invalid_limit';
  end if;
  if p_lease_seconds is null or p_lease_seconds < 30 or p_lease_seconds > 600 then
    raise exception 'invalid_lease';
  end if;

  if not exists (
    select 1 from public.crypto_pool_collector_control c
    where c.singleton = true and c.enabled = true
  ) then
    return;
  end if;

  update public.crypto_pool_telemetry_jobs j
  set status = 'cancelled',
      lease_until = null,
      last_error_code = 'member_consent_or_permission_revoked',
      updated_at = now()
  where j.status in ('pending', 'processing')
    and not exists (
      select 1
      from public.crypto_member_pool_watchers w
      where w.id = j.watcher_id
        and w.user_id = j.user_id
        and w.provider = 'f2pool'
        and w.auto_sync_enabled = true
        and w.watcher_permission_level = 1
    );

  update public.crypto_pool_telemetry_jobs j
  set status = 'failed',
      lease_until = null,
      last_error_code = 'attempt_limit_exhausted',
      updated_at = now()
  where j.attempt_count >= 10
    and (
      j.status = 'pending'
      or (j.status = 'processing' and j.lease_until <= now())
    );

  return query
  with candidates as (
    select j.id
    from public.crypto_pool_telemetry_jobs j
    join public.crypto_member_pool_watchers w
      on w.id = j.watcher_id and w.user_id = j.user_id
    where w.provider = 'f2pool'
      and w.auto_sync_enabled = true
      and w.watcher_permission_level = 1
      and j.attempt_count < 10
      and (
        (j.status = 'pending' and j.next_attempt_at <= now())
        or (j.status = 'processing' and j.lease_until <= now())
      )
      and not exists (
        select 1
        from public.crypto_pool_telemetry_jobs active
        where active.watcher_id = j.watcher_id
          and active.id <> j.id
          and active.status = 'processing'
          and active.lease_until > now()
      )
      and pg_try_advisory_xact_lock(hashtextextended(j.watcher_id::text, 0))
    order by j.next_attempt_at asc, j.created_at asc
    for update of j skip locked
    limit p_limit
  ),
  claimed as (
    update public.crypto_pool_telemetry_jobs j
    set status = 'processing',
        attempt_count = j.attempt_count + 1,
        lease_until = now() + make_interval(secs => p_lease_seconds),
        updated_at = now()
    from candidates c
    where j.id = c.id
    returning j.id, j.watcher_id, j.user_id, j.attempt_count, j.lease_until
  )
  select c.id, c.watcher_id, c.user_id, c.attempt_count, c.lease_until
  from claimed c;
end;
$$;

revoke all on function public.claim_crypto_pool_telemetry_jobs(integer, integer) from public, anon, authenticated;
grant execute on function public.claim_crypto_pool_telemetry_jobs(integer, integer) to service_role;
comment on function public.claim_crypto_pool_telemetry_jobs(integer, integer) is
  'Atomically leases at most 25 jobs, rechecks permission-1 consent, prevents overlapping leases per watcher, and retires exhausted jobs. Service role only.';
