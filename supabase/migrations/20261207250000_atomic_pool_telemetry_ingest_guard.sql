-- Make the final consent/kill-switch check and snapshot insert one transaction.
-- Row locks prevent a concurrent opt-out or kill-switch update from racing the write.
create or replace function public.ingest_crypto_pool_telemetry_snapshot(
  p_watcher_id uuid,
  p_event_id uuid,
  p_source_url text,
  p_hashrate numeric,
  p_hashrate_unit text,
  p_active_workers integer,
  p_source_observed_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean;
  v_user_id uuid;
  v_inserted_id uuid;
  v_existing_snapshot record;
begin
  if p_watcher_id is null or p_event_id is null
     or p_source_url is null or length(p_source_url) > 2048
     or p_hashrate is null or p_hashrate < 0 or p_hashrate > 1e30
     or p_hashrate_unit is null
     or p_hashrate_unit not in ('H/s', 'KH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s', 'EH/s')
     or p_active_workers is null or p_active_workers < 0 or p_active_workers > 1000000
     or p_source_observed_at is null
     or p_source_observed_at > now() + interval '5 minutes'
     or p_source_observed_at < now() - interval '7 days' then
    raise exception 'invalid_telemetry_payload' using errcode = '22023';
  end if;

  -- Lock order is always control row first, then watcher row.
  select c.enabled
    into v_enabled
    from public.crypto_pool_collector_control as c
   where c.singleton = true
   for share;

  if not found or v_enabled is distinct from true then
    raise exception 'collector_disabled' using errcode = '55000';
  end if;

  select w.user_id
    into v_user_id
    from public.crypto_member_pool_watchers as w
   where w.id = p_watcher_id
     and w.provider = 'f2pool'
     and w.read_only_url = p_source_url
     and w.auto_sync_enabled = true
     and w.watcher_permission_level = 1
   for share;

  if not found then
    raise exception 'watcher_consent_permission_or_source_invalid' using errcode = '42501';
  end if;

  insert into public.crypto_member_pool_snapshots (
    watcher_id,
    user_id,
    provider,
    provider_account_ref,
    hashrate,
    hashrate_unit,
    active_workers,
    provider_reported_unpaid_amount,
    provider_reported_asset,
    provider_payout_status,
    data_status,
    source_observed_at,
    fetched_at,
    verification_note
  ) values (
    p_watcher_id,
    v_user_id,
    'f2pool',
    'ingest:' || p_event_id::text,
    p_hashrate,
    p_hashrate_unit,
    p_active_workers,
    null,
    null,
    null,
    'observed',
    p_source_observed_at,
    clock_timestamp(),
    'Collector-authenticated observation only; F2Pool source data has not been independently verified.'
  )
  on conflict (watcher_id, provider_account_ref) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    -- A retry must carry the exact same observation; reusing an event ID
    -- with altered metrics is a conflict, not a harmless duplicate.
    select s.hashrate, s.hashrate_unit, s.active_workers, s.source_observed_at
      into v_existing_snapshot
      from public.crypto_member_pool_snapshots as s
     where s.watcher_id = p_watcher_id
       and s.provider_account_ref = 'ingest:' || p_event_id::text;

    if not found
       or v_existing_snapshot.hashrate is distinct from p_hashrate
       or v_existing_snapshot.hashrate_unit is distinct from p_hashrate_unit
       or v_existing_snapshot.active_workers is distinct from p_active_workers
       or v_existing_snapshot.source_observed_at is distinct from p_source_observed_at then
      raise exception 'event_id_payload_conflict' using errcode = '23505';
    end if;

    return jsonb_build_object('accepted', true, 'duplicate', true, 'data_status', 'observed');
  end if;

  return jsonb_build_object('accepted', true, 'duplicate', false, 'data_status', 'observed');
end;
$$;

revoke all on function public.ingest_crypto_pool_telemetry_snapshot(uuid, uuid, text, numeric, text, integer, timestamptz)
  from public, anon, authenticated;
grant execute on function public.ingest_crypto_pool_telemetry_snapshot(uuid, uuid, text, numeric, text, integer, timestamptz)
  to service_role;

comment on function public.ingest_crypto_pool_telemetry_snapshot(uuid, uuid, text, numeric, text, integer, timestamptz)
  is 'Atomically rechecks the collector kill switch and member permission-1 consent while locking both rows, then inserts observed-only telemetry. Never credits balances.';
