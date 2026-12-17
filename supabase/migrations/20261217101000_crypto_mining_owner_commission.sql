-- Capture the owner's configured share of verified net Crypto Harvest Hub platform revenue.
-- This table is populated only after an administrator verifies the corresponding payment proof.
-- Commission is calculated on platform_revenue_usd, not gross member payments or mining telemetry.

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

  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
    from public.owner_commission_settings
   where singleton = true
     and active = true;

  if v_owner_user_id is null or v_rate_bps is null or v_rate_bps <= 0 then
    return new;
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
    v_rate_bps,
    round(new.platform_revenue_usd * v_rate_bps / 10000, 12),
    'USD',
    jsonb_build_object(
      'purchase_request_id', new.purchase_request_id,
      'payment_reference', new.payment_reference,
      'platform_fee_bps', new.platform_fee_bps,
      'provider_settlement_usd', new.provider_settlement_usd,
      'confirmed_at', new.confirmed_at,
      'payment_evidence_url', new.payment_evidence_url
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.capture_crypto_mining_owner_commission() from public, anon, authenticated;

drop trigger if exists crypto_mining_platform_revenue_owner_commission
  on public.crypto_mining_platform_revenue;

create trigger crypto_mining_platform_revenue_owner_commission
after insert on public.crypto_mining_platform_revenue
for each row
execute function public.capture_crypto_mining_owner_commission();
