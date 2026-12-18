-- Mining contract sales charge a fixed 20% platform fee.
-- The owner receives the entire platform fee; do not apply the global 20% share twice.
alter table public.crypto_mining_contracts
  alter column platform_fee_bps set default 2000;
alter table public.crypto_mining_contracts
  drop constraint if exists crypto_mining_contracts_platform_fee_bps_check;
alter table public.crypto_mining_contracts
  add constraint crypto_mining_contracts_platform_fee_bps_check
  check (platform_fee_bps = 2000);

alter table public.crypto_mining_purchase_requests
  alter column platform_fee_bps_snapshot set default 2000;
alter table public.crypto_mining_purchase_requests
  drop constraint if exists crypto_mining_purchase_requests_platform_fee_bps_snapshot_check;
alter table public.crypto_mining_purchase_requests
  add constraint crypto_mining_purchase_requests_platform_fee_bps_snapshot_check
  check (platform_fee_bps_snapshot = 2000);

alter table public.crypto_mining_platform_revenue
  alter column platform_fee_bps set default 2000;
alter table public.crypto_mining_platform_revenue
  drop constraint if exists crypto_mining_platform_revenue_platform_fee_bps_check;
alter table public.crypto_mining_platform_revenue
  add constraint crypto_mining_platform_revenue_platform_fee_bps_check
  check (platform_fee_bps = 2000);

create or replace function public.audit_crypto_mining_payment_review()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  request_fee_bps integer;
begin
  if new.status is distinct from old.status then
    if not public.has_role((select auth.uid()), 'admin'::public.app_role) then
      raise exception 'Only administrators may review mining payment proofs';
    end if;
    if old.status <> 'submitted'
      or new.reviewed_by is distinct from (select auth.uid())
      or new.reviewed_at is null then
      raise exception 'A submitted payment requires one administrator review';
    end if;

    insert into public.crypto_mining_payment_audit
      (payment_id, actor_user_id, previous_status, new_status, admin_note)
    values
      (new.id, (select auth.uid()), old.status, new.status, new.admin_note);

    if new.status = 'verified' then
      select platform_fee_bps_snapshot
        into request_fee_bps
      from public.crypto_mining_purchase_requests
      where id = new.purchase_request_id;

      if request_fee_bps is distinct from 2000 then
        raise exception 'Mining contracts must use the fixed 20 percent platform fee';
      end if;

      insert into public.crypto_mining_platform_revenue (
        purchase_request_id,
        payment_reference,
        gross_received_usd,
        platform_fee_bps,
        platform_revenue_usd,
        provider_settlement_usd,
        payment_evidence_url,
        confirmed_at
      )
      values (
        new.purchase_request_id,
        case when new.method = 'crypto' then new.tx_hash else new.transaction_reference end,
        new.amount_usd,
        2000,
        round(new.amount_usd * 2000 / 10000.0, 2),
        new.amount_usd - round(new.amount_usd * 2000 / 10000.0, 2),
        new.payment_evidence_url,
        now()
      );
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.capture_crypto_mining_owner_commission()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
  v_member_user_id uuid;
begin
  if new.platform_revenue_usd is null or new.platform_revenue_usd <= 0 then
    return new;
  end if;

  if new.platform_fee_bps is distinct from 2000 then
    raise exception 'Mining platform revenue must use the fixed 20 percent fee';
  end if;

  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true
    and active = true;

  if v_owner_user_id is null or v_rate_bps is distinct from 2000 then
    raise exception 'Active 20 percent owner commission settings are required';
  end if;

  select user_id
    into v_member_user_id
  from public.crypto_mining_purchase_requests
  where id = new.purchase_request_id;

  if v_member_user_id is null then
    raise exception 'Verified mining revenue has no attributed member';
  end if;

  insert into public.owner_commission_ledger (
    owner_user_id,
    module_key,
    source_table,
    source_id,
    member_user_id,
    gross_amount,
    eligible_net_amount,
    commission_rate_bps,
    commission_amount,
    currency,
    evidence
  )
  values (
    v_owner_user_id,
    'crypto_harvest_hub',
    'crypto_mining_platform_revenue',
    new.id,
    v_member_user_id,
    new.gross_received_usd,
    new.platform_revenue_usd,
    10000,
    new.platform_revenue_usd,
    'USD',
    jsonb_build_object(
      'purchase_request_id', new.purchase_request_id,
      'payment_reference', new.payment_reference,
      'platform_fee_bps', new.platform_fee_bps,
      'provider_settlement_usd', new.provider_settlement_usd,
      'owner_share_of_platform_fee_bps', 10000,
      'confirmed_at', new.confirmed_at,
      'payment_evidence_url', new.payment_evidence_url
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$function$;
