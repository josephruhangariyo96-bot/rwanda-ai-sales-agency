-- Atomic, server-only snapshot ingestion.
-- Lock the kill-switch and watcher rows until the insert commits so a concurrent
-- disable/revocation cannot race past the consent check.
alter table public.crypto_member_pool_snapshots
  add column if not exists ingest_event_id uuid;

create unique index if not exists crypto_member_pool_snapshots_watcher_ingest_event_uidx
  on public.crypto_member_pool_snapshots (watcher_id, ingest_event_id)
  where ingest_event_id is not null;

create or replace function public.ingest_member_pool_telemetry_snapshot(
  p_watcher_id uuid,
  p_event_id uuid,
  p_source_url text,
  p_hashrate numeric,
  p_active_workers integer,
  p_hashrate_unit text,
  p_source_observed_at timestamptz
)
returns table (result_code text, snapshot_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_collector_enabled boolean;
  v_watcher public.crypto_member_pool_watchers%rowtype;
  v_snapshot_id uuid;
begin
  if p_watcher_id is null or p_event_id is null
     or p_source_url is null or length(p_source_url) > 2048
     or p_hashrate is null or p_hashrate < 0 or p_hashrate > 1e30
     or p_active_workers is null or p_active_workers < 0 or p_active_workers > 1000000
     or p_hashrate_unit is null
     or p_hashrate_unit not in ('H/s', 'KH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s', 'EH/s')
     or p_source_observed_at is null
     or p_source_observed_at > now() + interval '5 minutes'
     or p_source_observed_at < now() - interval '7 days' then
    return query select 'invalid_input'::text, null::uuid;
    return;
  end if;

  select c.enabled into v_collector_enabled
  from public.crypto_pool_collector_control c
  where c.singleton = true
  for share;

  if coalesce(v_collector_enabled, false) is not true then
    return query select 'collector_disabled'::text, null::uuid;
    return;
  end if;

  select w.* into v_watcher
  from public.crypto_member_pool_watchers w
  where w.id = p_watcher_id
  for share;

  if not found
     or v_watcher.provider <> 'f2pool'
     or v_watcher.auto_sync_enabled is not true
     or v_watcher.watcher_permission_level <> 1
     or v_watcher.read_only_url <> p_source_url then
    return query select 'consent_or_source_invalid'::text, null::uuid;
    return;
  end if;

  insert into public.crypto_member_pool_snapshots (
    watcher_id,
    user_id,
    provider,
    ingest_event_id,
    hashrate,
    hashrate_unit,
    active_workers,
    data_status,
    source_observed_at,
    fetched_at
  )
  values (
    v_watcher.id,
    v_watcher.user_id,
    'f2pool',
    p_event_id,
    p_hashrate,
    p_hashrate_unit,
    p_active_workers,
    'observed',
    p_source_observed_at,
    now()
  )
  on conflict (watcher_id, ingest_event_id)
    where ingest_event_id is not null
    do nothing
  returning id into v_snapshot_id;

  if v_snapshot_id is null then
    return query select 'duplicate_event'::text, null::uuid;
  else
    return query select 'snapshot_saved'::text, v_snapshot_id;
  end if;
end;
$$;

revoke all on function public.ingest_member_pool_telemetry_snapshot(
  uuid, uuid, text, numeric, integer, text, timestamptz
) from public, anon, authenticated;
grant execute on function public.ingest_member_pool_telemetry_snapshot(
  uuid, uuid, text, numeric, integer, text, timestamptz
) to service_role;

comment on function public.ingest_member_pool_telemetry_snapshot(
  uuid, uuid, text, numeric, integer, text, timestamptz
) is
  'Atomically rechecks the global collector kill switch, member-owned permission-1 consent and exact watcher URL, then inserts an observed-only snapshot. Row locks serialize ingestion against concurrent consent revocation and kill-switch disable. Service role only.';
