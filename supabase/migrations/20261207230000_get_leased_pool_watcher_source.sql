-- Reveal a watcher bearer URL only to a trusted server worker holding a live lease.
create or replace function public.get_leased_pool_watcher_source(
  p_job_id uuid,
  p_attempt_count integer
)
returns table (
  watcher_id uuid,
  provider text,
  read_only_url text,
  user_id uuid,
  lease_until timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_job_id is null or p_attempt_count is null
     or p_attempt_count < 1 or p_attempt_count > 10 then
    raise exception 'invalid_job_attempt';
  end if;

  return query
  select
    w.id,
    w.provider,
    w.read_only_url,
    j.user_id,
    j.lease_until
  from public.crypto_pool_telemetry_jobs j
  join public.crypto_member_pool_watchers w
    on w.id = j.watcher_id
   and w.user_id = j.user_id
  where j.id = p_job_id
    and j.status = 'processing'
    and j.attempt_count = p_attempt_count
    and j.lease_until is not null
    and j.lease_until > now()
    and w.provider = 'f2pool'
    and w.auto_sync_enabled = true
    and w.watcher_permission_level = 1;

  -- An empty result means the lease expired, ownership changed, or consent was revoked.
end;
$$;

revoke all on function public.get_leased_pool_watcher_source(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.get_leased_pool_watcher_source(uuid, integer)
  to service_role;

comment on function public.get_leased_pool_watcher_source(uuid, integer) is
  'Returns a member-owned permission-1 F2Pool bearer watcher URL only for a currently processing, unexpired job lease. Service role only; never call from a client or log the returned URL.';
