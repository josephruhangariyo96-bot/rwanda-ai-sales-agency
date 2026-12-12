-- Extend the existing crypto opportunity claim ledger with evidence-backed USD valuation.
-- A USD figure is informational only and is never a payout or a platform balance.

alter table public.crypto_opportunity_claims
  add column if not exists usd_price numeric(24,12),
  add column if not exists usd_value numeric(24,8),
  add column if not exists price_source_url text,
  add column if not exists price_observed_at timestamptz,
  add column if not exists value_verified boolean not null default false;

alter table public.crypto_opportunity_claims
  add constraint crypto_claim_usd_value_nonnegative
    check (usd_price is null or usd_price >= 0),
  add constraint crypto_claim_usd_amount_nonnegative
    check (usd_value is null or usd_value >= 0),
  add constraint crypto_claim_usd_source_https
    check (price_source_url is null or price_source_url ~ '^https://'),
  add constraint crypto_claim_usd_evidence_consistency
    check (
      (value_verified = false and usd_price is null and usd_value is null
        and price_source_url is null and price_observed_at is null)
      or
      (value_verified = true and status = 'confirmed'
        and transaction_hash is not null
        and verified_amount is not null and verified_amount > 0
        and verified_asset_symbol is not null
        and usd_price is not null and usd_price > 0
        and usd_value is not null and usd_value > 0
        and price_source_url is not null and price_observed_at is not null
        and abs(usd_value - round(verified_amount * usd_price, 8)) <= 0.00000001)
    );

create or replace function public.admin_review_crypto_reward_claim(
  p_actor_user_id uuid,
  p_claim_id uuid,
  p_status text,
  p_verified_amount numeric default null,
  p_verified_asset_symbol text default null,
  p_admin_note text default null,
  p_transaction_hash text default null,
  p_usd_price numeric default null,
  p_price_source_url text default null,
  p_price_observed_at timestamptz default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.crypto_opportunity_claims%rowtype;
  v_tx_hash text;
  v_usd_value numeric(24,8);
  v_value_verified boolean := false;
begin
  if p_actor_user_id is null or not public.has_role(p_actor_user_id, 'admin') then
    raise exception 'Forbidden: administrator access required';
  end if;
  if p_status not in ('reviewing','confirmed','rejected') then
    raise exception 'Invalid claim review status';
  end if;

  select * into v_claim
  from public.crypto_opportunity_claims
  where id = p_claim_id
  for update;

  if not found then raise exception 'Claim not found'; end if;
  if v_claim.status in ('confirmed','rejected') then
    raise exception 'This claim has already been finalized';
  end if;

  v_tx_hash := nullif(trim(coalesce(p_transaction_hash, v_claim.transaction_hash)), '');

  if p_status = 'confirmed' then
    if p_verified_amount is null or p_verified_amount <= 0
       or nullif(trim(p_verified_asset_symbol), '') is null then
      raise exception 'Confirmed claims require the verified amount and asset symbol';
    end if;
    if v_claim.provider_event_id is null and v_tx_hash is null then
      raise exception 'A provider event ID or transaction hash is required for confirmation';
    end if;
  end if;

  if p_usd_price is not null or p_price_source_url is not null or p_price_observed_at is not null then
    if p_status <> 'confirmed' or v_tx_hash is null
       or p_verified_amount is null or p_verified_amount <= 0
       or p_usd_price is null or p_usd_price <= 0
       or p_price_source_url is null or p_price_source_url !~ '^https://'
       or p_price_observed_at is null then
      raise exception 'USD valuation requires a confirmed on-chain receipt and timestamped HTTPS price source';
    end if;
    -- Reject stale quotes (>24h) and future-dated quotes (>5m clock skew).
    if p_price_observed_at < now() - interval '24 hours'
       or p_price_observed_at > now() + interval '5 minutes' then
      raise exception 'Price observation must be no older than 24 hours and no more than 5 minutes in the future';
    end if;
    v_usd_value := round(p_verified_amount * p_usd_price, 8);
    if v_usd_value <= 0 then raise exception 'Calculated USD value must be positive'; end if;
    v_value_verified := true;
  end if;

  update public.crypto_opportunity_claims
  set status = p_status,
      verified_amount = case when p_status = 'confirmed' then p_verified_amount else null end,
      verified_asset_symbol = case when p_status = 'confirmed' then upper(trim(p_verified_asset_symbol)) else null end,
      transaction_hash = coalesce(v_tx_hash, transaction_hash),
      admin_note = nullif(trim(p_admin_note), ''),
      reviewed_by = p_actor_user_id,
      reviewed_at = now(),
      value_verified = v_value_verified,
      usd_price = case when v_value_verified then p_usd_price else null end,
      usd_value = case when v_value_verified then v_usd_value else null end,
      price_source_url = case when v_value_verified then p_price_source_url else null end,
      price_observed_at = case when v_value_verified then p_price_observed_at else null end
  where id = p_claim_id;

  insert into public.crypto_audit_events(actor_user_id, action, target_type, target_id, metadata)
  values (
    p_actor_user_id,
    'crypto_reward_claim_' || p_status,
    'crypto_opportunity_claim',
    p_claim_id,
    jsonb_build_object(
      'member_id', v_claim.user_id,
      'opportunity_id', v_claim.opportunity_id,
      'verified_amount', case when p_status = 'confirmed' then p_verified_amount else null end,
      'verified_asset_symbol', case when p_status = 'confirmed' then upper(trim(p_verified_asset_symbol)) else null end,
      'value_verified', v_value_verified,
      'usd_value', case when v_value_verified then v_usd_value else null end,
      'price_source_url', case when v_value_verified then p_price_source_url else null end,
      'price_observed_at', case when v_value_verified then p_price_observed_at else null end
    )
  );
end;
$$;

revoke all on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text) from public, anon, authenticated;
revoke all on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,numeric,text,timestamptz) from public, anon, authenticated;
grant execute on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,numeric,text,timestamptz) to service_role;

comment on column public.crypto_opportunity_claims.usd_value is
  'Informational USD valuation derived only from a verified token receipt and timestamped HTTPS price source; not a payout or cash balance.';
