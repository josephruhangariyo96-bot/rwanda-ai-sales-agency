-- Notify members and administrators about submitted and reviewed Crypto Harvest Hub claims.
-- This is additive and does not credit rewards, change balances, or alter claim review rules.

create or replace function public.emit_crypto_opportunity_claim_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_key text;
  v_event_type text;
  v_title_key text;
  v_admin record;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_event_key := 'created';
    v_title_key := 'notifications.request_received';
  else
    v_event_key := 'status:' || new.status;
    v_title_key := 'notifications.request_status_changed';
  end if;

  v_event_type := 'crypto_opportunity_claims.' || v_event_key;

  -- The member receives a generic status event; reward amounts and evidence stay private.
  insert into public.user_notifications (
    recipient_user_id,
    source_table,
    source_record_id,
    event_key,
    event_type,
    module_key,
    title_key,
    metadata
  )
  values (
    new.user_id,
    'crypto_opportunity_claims',
    new.id,
    v_event_key,
    v_event_type,
    'crypto_harvest_hub',
    v_title_key,
    jsonb_build_object('status', new.status)
  )
  on conflict (recipient_user_id, source_table, source_record_id, event_key)
  do nothing;

  -- Notify administrators from the trusted role table, never from client input.
  for v_admin in
    select r.user_id
    from public.user_roles r
    where r.role::text = 'admin'
  loop
    insert into public.user_notifications (
      recipient_user_id,
      source_table,
      source_record_id,
      event_key,
      event_type,
      module_key,
      title_key,
      metadata
    )
    values (
      v_admin.user_id,
      'crypto_opportunity_claims',
      new.id,
      v_event_key,
      v_event_type,
      'crypto_harvest_hub',
      v_title_key,
      jsonb_build_object('status', new.status)
    )
    on conflict (recipient_user_id, source_table, source_record_id, event_key)
    do nothing;
  end loop;

  return new;
end;
$$;

revoke all on function public.emit_crypto_opportunity_claim_notification()
  from public, anon, authenticated;

drop trigger if exists notify_crypto_opportunity_claims_event
  on public.crypto_opportunity_claims;

create trigger notify_crypto_opportunity_claims_event
  after insert or update of status
  on public.crypto_opportunity_claims
  for each row
  execute function public.emit_crypto_opportunity_claim_notification();
