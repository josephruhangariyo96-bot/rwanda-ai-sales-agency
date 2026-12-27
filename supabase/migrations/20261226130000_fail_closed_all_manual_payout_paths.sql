-- Fail closed across all admin payout RPCs until independent provider verification exists.
-- Manual references, hashes, URLs, screenshots and admin assertions are not payment proof.
-- This migration intentionally preserves review/reject/refund workflows while blocking paid transitions.
begin;

create or replace function public.wallet_admin_review_withdrawal(
  p_request uuid,
  p_paid boolean,
  p_provider_reference text default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_req public.wallet_withdrawal_requests%rowtype;
  v_account uuid;
begin
  if auth.uid() is null
    or not exists (
      select 1 from public.user_roles r
      where r.user_id = auth.uid() and r.role::text = 'admin'
    ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_paid is null then
    raise exception 'Payout decision is required' using errcode = '22023';
  end if;
  if p_paid then
    raise exception 'Paid status is blocked until independent provider verification confirms recipient, currency, amount and unique transaction event'
      using errcode = '55000';
  end if;

  select * into v_req
  from public.wallet_withdrawal_requests
  where id = p_request
  for update;
  if not found or v_req.status <> 'pending' then
    raise exception 'Pending withdrawal not found' using errcode = '55000';
  end if;
  if v_req.user_id = auth.uid() then
    raise exception 'Admins cannot review their own withdrawal requests' using errcode = '42501';
  end if;

  select id into v_account
  from public.wallet_accounts
  where user_id = v_req.user_id and currency = v_req.currency
  for update;
  if v_account is null then
    raise exception 'Wallet account for refund was not found' using errcode = 'P0002';
  end if;

  insert into public.wallet_ledger(
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  ) values (
    v_account, v_req.user_id, v_req.currency, 'withdrawal_refund', v_req.amount,
    'withdrawal-refund:' || v_req.id::text, 'Refund for rejected withdrawal', auth.uid()
  );

  update public.wallet_withdrawal_requests
  set status = 'rejected', admin_note = p_note,
      reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_request and status = 'pending';
  if not found then
    raise exception 'Withdrawal changed during review' using errcode = '40001';
  end if;
end;
$function$;

create or replace function public.admin_update_crypto_withdrawal(
  p_id uuid,
  p_status text,
  p_tx_hash text default null,
  p_provider_reference text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_old public.crypto_withdrawal_records%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Forbidden: administrator access required' using errcode = '42501';
  end if;
  if p_status not in ('reviewing', 'rejected', 'paid') then
    raise exception 'Unsupported withdrawal status' using errcode = '22023';
  end if;
  if p_status = 'paid' then
    raise exception 'Paid status is blocked until independent chain/provider verification confirms destination, asset, amount and unique transaction event'
      using errcode = '55000';
  end if;
  if p_tx_hash is not null and length(btrim(p_tx_hash)) > 200 then
    raise exception 'Transaction hash is too long' using errcode = '22023';
  end if;
  if p_provider_reference is not null and length(btrim(p_provider_reference)) > 200 then
    raise exception 'Provider reference is too long' using errcode = '22023';
  end if;

  select * into v_old
  from public.crypto_withdrawal_records
  where id = p_id
  for update;
  if not found then
    raise exception 'Withdrawal record not found' using errcode = 'P0002';
  end if;
  if v_old.status in ('paid', 'rejected') then
    raise exception 'A paid or rejected withdrawal is closed and cannot be changed' using errcode = '55000';
  end if;

  update public.crypto_withdrawal_records
  set status = p_status,
      tx_hash = coalesce(nullif(btrim(p_tx_hash), ''), tx_hash),
      provider_reference = coalesce(nullif(btrim(p_provider_reference), ''), provider_reference)
  where id = p_id;

  insert into public.crypto_audit_events(
    actor_user_id, action, target_type, target_id, metadata
  ) values (
    v_actor, 'crypto_withdrawal_status_updated', 'crypto_withdrawal', p_id::text,
    jsonb_build_object(
      'previous_status', v_old.status, 'new_status', p_status,
      'asset', v_old.asset, 'network', v_old.network, 'amount', v_old.amount,
      'tx_hash_provided', nullif(btrim(p_tx_hash), '') is not null,
      'provider_reference_provided', nullif(btrim(p_provider_reference), '') is not null
    )
  );
end;
$function$;

create or replace function public.admin_mark_marketplace_seller_settlement_paid(
  p_settlement_id uuid,
  p_payout_reference text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_settlement_id is null then
    raise exception 'A seller settlement is required' using errcode = '22023';
  end if;

  -- Keep the RPC signature for compatibility, but do not accept a manually typed reference as proof.
  raise exception 'Seller settlement payout is blocked until independently verified provider evidence is available'
    using errcode = '55000';
end;
$function$;

create or replace function public.admin_set_owner_commission_status(
  p_commission_id uuid,
  p_status text,
  p_payout_reference text default null,
  p_evidence jsonb default '{}'::jsonb
)
returns public.owner_commission_ledger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_row public.owner_commission_ledger;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'paid', 'reversed') then
    raise exception 'Unsupported commission status' using errcode = '22023';
  end if;
  if p_status = 'paid' then
    raise exception 'Commission payout is blocked until independent provider verification confirms beneficiary, currency, amount and unique transaction event'
      using errcode = '55000';
  end if;
  if p_status = 'reversed' and nullif(btrim(p_evidence->>'reason'), '') is null then
    raise exception 'A reversal reason is required' using errcode = '22023';
  end if;

  update public.owner_commission_ledger
  set status = p_status,
      approved_at = case when p_status = 'approved' then now() else approved_at end,
      reversed_at = case when p_status = 'reversed' then now() else reversed_at end,
      evidence = evidence || coalesce(p_evidence, '{}'::jsonb)
  where id = p_commission_id
    and (
      (p_status = 'approved' and status = 'pending')
      or (p_status = 'reversed' and status in ('pending', 'approved'))
    )
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Commission not found or invalid status transition' using errcode = '55000';
  end if;
  return v_row;
end;
$function$;

create or replace function public.admin_review_crypto_mining_profit_withdrawal(
  p_withdrawal_request_id uuid,
  p_decision text,
  p_provider_payout_reference text default null,
  p_payout_evidence_url text default null,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_request public.crypto_mining_profit_withdrawal_requests%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_withdrawal_request_id is null
    or p_decision is null
    or p_decision not in ('approve', 'reject') then
    raise exception 'Only approve or reject are currently permitted; paid requires independent provider verification'
      using errcode = '22023';
  end if;

  select * into v_request
  from public.crypto_mining_profit_withdrawal_requests
  where id = p_withdrawal_request_id
  for update;
  if not found then
    raise exception 'Mining withdrawal request not found' using errcode = 'P0002';
  end if;
  if v_request.member_user_id = v_actor then
    raise exception 'Admins cannot review their own mining withdrawal requests' using errcode = '42501';
  end if;

  if p_decision = 'approve' then
    if v_request.status = 'approved' then
      return jsonb_build_object('ok', true, 'status', 'approved', 'idempotent_replay', true);
    end if;
    if v_request.status <> 'pending' then
      raise exception 'Only pending mining withdrawals can be approved' using errcode = '55000';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
    set status = 'approved', reviewed_by = v_actor, reviewed_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note, ''), 2000), '')
    where id = v_request.id;
  else
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok', true, 'status', 'rejected', 'idempotent_replay', true);
    end if;
    if v_request.status not in ('pending', 'approved') then
      raise exception 'Only pending or approved mining withdrawals can be rejected' using errcode = '55000';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
    set status = 'rejected', reviewed_by = v_actor, reviewed_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note, ''), 2000), '')
    where id = v_request.id;
  end if;

  -- Commission rows are currently created atomically with this withdrawal request.
  -- On rejection, void only the rows linked to this request; never mark them paid.
  if p_decision = 'reject' then
    update public.crypto_referral_commissions
    set status = 'reversed'
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and status in ('pending', 'approved');

    update public.owner_commission_ledger
    set status = 'reversed', reversed_at = now()
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status in ('pending', 'approved');
  end if;
  insert into public.crypto_audit_events(
    actor_user_id, action, target_type, target_id, metadata
  ) values (
    v_actor,
    case when p_decision = 'approve'
      then 'mining_profit_withdrawal_approved'
      else 'mining_profit_withdrawal_rejected' end,
    'crypto_mining_profit_withdrawal_requests',
    v_request.id::text,
    jsonb_build_object(
      'request_reference', v_request.request_reference,
      'member_user_id', v_request.member_user_id,
      'decision', p_decision,
      'payout_currency', v_request.payout_currency,
      'payout_amount', v_request.payout_amount
    )
  );

  return jsonb_build_object(
    'ok', true,
    'withdrawal_request_id', v_request.id,
    'status', case when p_decision = 'approve' then 'approved' else 'rejected' end
  );
end;
$function$;


create or replace function public.admin_update_referral_commission(
  p_id uuid,
  p_status text,
  p_payout_reference text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_old public.crypto_referral_commissions%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Forbidden: administrator access required' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'reversed', 'paid') then
    raise exception 'Unsupported commission status' using errcode = '22023';
  end if;
  if p_status = 'paid' then
    raise exception 'Referral commission payout is blocked until independent provider verification confirms beneficiary, currency, amount and unique transaction event'
      using errcode = '55000';
  end if;
  if p_payout_reference is not null and length(btrim(p_payout_reference)) > 200 then
    raise exception 'Payout reference is too long' using errcode = '22023';
  end if;

  select * into v_old
  from public.crypto_referral_commissions
  where id = p_id
  for update;
  if not found then
    raise exception 'Commission record not found' using errcode = 'P0002';
  end if;
  if v_old.status in ('paid', 'reversed') then
    raise exception 'Paid or reversed commissions are closed' using errcode = '55000';
  end if;
  if p_status = 'approved' and v_old.status <> 'pending' then
    raise exception 'Only pending commissions can be approved' using errcode = '55000';
  end if;
  if p_status = 'reversed' and v_old.status <> 'pending' then
    raise exception 'Only pending commissions can be reversed' using errcode = '55000';
  end if;

  update public.crypto_referral_commissions
  set status = p_status
  where id = p_id;
  insert into public.crypto_audit_events(
    actor_user_id, action, target_type, target_id, metadata
  ) values (
    v_actor, 'referral_commission_status_updated', 'crypto_referral_commissions', p_id::text,
    jsonb_build_object(
      'previous_status', v_old.status,
      'new_status', p_status,
      'commission_amount', v_old.commission_amount,
      'asset', v_old.asset,
      'payout_reference_provided', false
    )
  );
end;
$function$;


-- Mining withdrawals reserve previously verified settlement profit only.
-- Commission ledger entries are intentionally NOT created or reversed here:
-- they must be written by the independently authenticated settlement transaction.
create or replace function public.crypto_mining_submit_profit_withdrawal(
  p_request_reference uuid,
  p_source_profit_usd numeric,
  p_payout_currency text,
  p_payout_method text,
  p_payout_destination text,
  p_conversion_quote_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_member uuid := auth.uid();
  v_referrer uuid;
  v_owner uuid;
  v_quote public.wallet_conversion_quotes%rowtype;
  v_existing public.crypto_mining_profit_withdrawal_requests%rowtype;
  v_settlement record;
  v_request_id uuid;
  v_remaining numeric(20,8);
  v_available numeric(20,8);
  v_reserved numeric(20,8);
  v_take numeric(20,8);
  v_referral_amount numeric(20,8);
  v_platform_amount numeric(20,8);
  v_member_amount numeric(20,8);
  v_payout_amount numeric(20,6);
  v_scale integer;
  v_evidence_url text;
  v_destination text := btrim(coalesce(p_payout_destination, ''));
begin
  if v_member is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_request_reference is null then
    raise exception 'A stable withdrawal request reference is required' using errcode = '22023';
  end if;
  if p_source_profit_usd is null or p_source_profit_usd <= 0
    or p_source_profit_usd::text in ('NaN','Infinity','-Infinity')
    or p_source_profit_usd <> round(p_source_profit_usd, 8) then
    raise exception 'Enter a positive mining profit amount with at most 8 decimal places' using errcode = '22023';
  end if;
  if p_payout_currency is null or p_payout_currency not in ('RWF','USDT')
    or p_payout_method is null
    or (p_payout_currency = 'RWF' and p_payout_method <> 'momo')
    or (p_payout_currency = 'USDT' and p_payout_method <> 'usdt_trc20')
    or length(v_destination) < 6 or length(v_destination) > 200 then
    raise exception 'Choose a valid MTN MoMo/RWF or USDT TRC20 destination' using errcode = '22023';
  end if;
  if p_payout_method = 'usdt_trc20' and v_destination !~ '^T[1-9A-HJ-NP-Za-km-z]{33}
    raise exception 'Enter a valid USDT TRC20 address' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_reference::text, 0));
  select * into v_existing
  from public.crypto_mining_profit_withdrawal_requests
  where request_reference = p_request_reference
  for update;
  if found then
    if v_existing.member_user_id is distinct from v_member
      or v_existing.source_profit_usd is distinct from p_source_profit_usd
      or v_existing.payout_currency is distinct from p_payout_currency
      or v_existing.payout_method is distinct from p_payout_method
      or v_existing.payout_destination is distinct from v_destination
      or v_existing.conversion_quote_id is distinct from p_conversion_quote_id then
      raise exception 'Withdrawal reference already used for different request details' using errcode = '22023';
    end if;
    return jsonb_build_object('ok',true,'withdrawal_request_id',v_existing.id,'status',v_existing.status,'idempotent_replay',true);
  end if;

  select a.referrer_user_id into v_referrer
  from public.crypto_referral_attributions a
  where a.referred_user_id = v_member
  for share;
  if v_referrer = v_member then v_referrer := null; end if;

  select s.owner_user_id into v_owner
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true
  for share;
  if v_owner is null or v_owner = v_member then
    raise exception 'The platform owner beneficiary is not configured' using errcode = '55000';
  end if;

  select * into v_quote
  from public.wallet_conversion_quotes q
  where q.id = p_conversion_quote_id and q.source_currency = 'USD'
    and q.target_currency = p_payout_currency and q.active = true and q.valid_until > now()
  for share;
  if not found then
    raise exception 'A current valid USD conversion quote is required' using errcode = '55000';
  end if;

  v_scale := case when p_payout_currency = 'RWF' then 0 else 6 end;
  v_referral_amount := case when v_referrer is null then 0 else round(p_source_profit_usd * 0.05,8) end;
  v_platform_amount := case when v_referrer is null then round(p_source_profit_usd * 0.20,8) else round(p_source_profit_usd * 0.15,8) end;
  v_member_amount := round(p_source_profit_usd * 0.80,8);
  v_payout_amount := round(v_member_amount * v_quote.rate,v_scale);
  if v_platform_amount <= 0 or v_payout_amount <= 0 then
    raise exception 'The profit amount is too small to allocate a positive owner and member share' using errcode = '22023';
  end if;

  insert into public.crypto_mining_profit_withdrawal_requests (
    request_reference,member_user_id,referrer_user_id,owner_user_id,
    source_profit_usd,referral_commission_usd,platform_commission_usd,
    member_profit_usd,payout_currency,payout_method,payout_destination,
    payout_amount,conversion_quote_id,conversion_rate,conversion_source_label,
    conversion_source_url,conversion_valid_until
  ) values (
    p_request_reference,v_member,v_referrer,v_owner,
    p_source_profit_usd,v_referral_amount,v_platform_amount,
    v_member_amount,p_payout_currency,p_payout_method,v_destination,
    v_payout_amount,v_quote.id,v_quote.rate,v_quote.source_label,
    v_quote.source_url,v_quote.valid_until
  ) returning id into v_request_id;

  v_remaining := p_source_profit_usd;
  -- Lock verified settlements in stable order and reserve only unallocated realized net profit.
  for v_settlement in
    select s.id,s.net_profit_usd,s.evidence_url
    from public.crypto_mining_profit_settlements s
    where s.member_user_id = v_member and s.net_profit_usd is not null and s.net_profit_usd > 0
    order by s.verified_at,s.id
    for update
  loop
    select coalesce(sum(a.allocated_usd),0) into v_reserved
    from public.crypto_mining_profit_withdrawal_allocations a
    join public.crypto_mining_profit_withdrawal_requests r on r.id = a.withdrawal_request_id
    where a.profit_settlement_id = v_settlement.id and r.status in ('pending','approved','paid');
    v_available := greatest(v_settlement.net_profit_usd-v_reserved,0);
    if v_available > 0 then
      v_take := least(v_remaining,v_available);
      insert into public.crypto_mining_profit_withdrawal_allocations(withdrawal_request_id,profit_settlement_id,allocated_usd)
      values(v_request_id,v_settlement.id,v_take);
      v_remaining := v_remaining-v_take;
      if v_evidence_url is null then v_evidence_url := v_settlement.evidence_url; end if;
    end if;
    exit when v_remaining <= 0;
  end loop;
  if v_remaining > 0 then
    raise exception 'Insufficient verified, unallocated mining profit' using errcode = '22023';
  end if;

  -- No referral/owner commission ledger writes here. Settlement processing owns those entries.
  insert into public.crypto_audit_events(actor_user_id,action,target_type,target_id,metadata)
  values(v_member,'mining_profit_withdrawal_requested',
    'crypto_mining_profit_withdrawal_requests',v_request_id::text,
    jsonb_build_object('request_reference',p_request_reference,
      'source_profit_usd',p_source_profit_usd,'referral_commission_usd',v_referral_amount,
      'platform_commission_usd',v_platform_amount,'member_profit_usd',v_member_amount,
      'payout_currency',p_payout_currency,'payout_amount',v_payout_amount,
      'settlement_evidence_present',v_evidence_url is not null));
  return jsonb_build_object('ok',true,'withdrawal_request_id',v_request_id,'status','pending',
    'source_profit_usd',p_source_profit_usd,'referral_commission_usd',v_referral_amount,
    'platform_commission_usd',v_platform_amount,'member_profit_usd',v_member_amount,
    'payout_currency',p_payout_currency,'payout_amount',v_payout_amount,
    'conversion_quote_id',v_quote.id);
end;
$function$;


commit;
 then
    raise exception 'Enter a valid USDT TRC20 address' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_reference::text, 0));
  select * into v_existing
  from public.crypto_mining_profit_withdrawal_requests
  where request_reference = p_request_reference
  for update;
  if found then
    if v_existing.member_user_id is distinct from v_member
      or v_existing.source_profit_usd is distinct from p_source_profit_usd
      or v_existing.payout_currency is distinct from p_payout_currency
      or v_existing.payout_method is distinct from p_payout_method
      or v_existing.payout_destination is distinct from v_destination
      or v_existing.conversion_quote_id is distinct from p_conversion_quote_id then
      raise exception 'Withdrawal reference already used for different request details' using errcode = '22023';
    end if;
    return jsonb_build_object('ok',true,'withdrawal_request_id',v_existing.id,'status',v_existing.status,'idempotent_replay',true);
  end if;

  select a.referrer_user_id into v_referrer
  from public.crypto_referral_attributions a
  where a.referred_user_id = v_member
  for share;
  if v_referrer = v_member then v_referrer := null; end if;

  select s.owner_user_id into v_owner
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true
  for share;
  if v_owner is null or v_owner = v_member then
    raise exception 'The platform owner beneficiary is not configured' using errcode = '55000';
  end if;

  select * into v_quote
  from public.wallet_conversion_quotes q
  where q.id = p_conversion_quote_id and q.source_currency = 'USD'
    and q.target_currency = p_payout_currency and q.active = true and q.valid_until > now()
  for share;
  if not found then
    raise exception 'A current valid USD conversion quote is required' using errcode = '55000';
  end if;

  v_scale := case when p_payout_currency = 'RWF' then 0 else 6 end;
  v_referral_amount := case when v_referrer is null then 0 else round(p_source_profit_usd * 0.05,8) end;
  v_platform_amount := case when v_referrer is null then round(p_source_profit_usd * 0.20,8) else round(p_source_profit_usd * 0.15,8) end;
  v_member_amount := round(p_source_profit_usd * 0.80,8);
  v_payout_amount := round(v_member_amount * v_quote.rate,v_scale);
  if v_platform_amount <= 0 or v_payout_amount <= 0 then
    raise exception 'The profit amount is too small to allocate a positive owner and member share' using errcode = '22023';
  end if;

  insert into public.crypto_mining_profit_withdrawal_requests (
    request_reference,member_user_id,referrer_user_id,owner_user_id,
    source_profit_usd,referral_commission_usd,platform_commission_usd,
    member_profit_usd,payout_currency,payout_method,payout_destination,
    payout_amount,conversion_quote_id,conversion_rate,conversion_source_label,
    conversion_source_url,conversion_valid_until
  ) values (
    p_request_reference,v_member,v_referrer,v_owner,
    p_source_profit_usd,v_referral_amount,v_platform_amount,
    v_member_amount,p_payout_currency,p_payout_method,v_destination,
    v_payout_amount,v_quote.id,v_quote.rate,v_quote.source_label,
    v_quote.source_url,v_quote.valid_until
  ) returning id into v_request_id;

  v_remaining := p_source_profit_usd;
  -- Lock verified settlements in stable order and reserve only unallocated realized net profit.
  for v_settlement in
    select s.id,s.net_profit_usd,s.evidence_url
    from public.crypto_mining_profit_settlements s
    where s.member_user_id = v_member and s.net_profit_usd is not null and s.net_profit_usd > 0
    order by s.verified_at,s.id
    for update
  loop
    select coalesce(sum(a.allocated_usd),0) into v_reserved
    from public.crypto_mining_profit_withdrawal_allocations a
    join public.crypto_mining_profit_withdrawal_requests r on r.id = a.withdrawal_request_id
    where a.profit_settlement_id = v_settlement.id and r.status in ('pending','approved','paid');
    v_available := greatest(v_settlement.net_profit_usd-v_reserved,0);
    if v_available > 0 then
      v_take := least(v_remaining,v_available);
      insert into public.crypto_mining_profit_withdrawal_allocations(withdrawal_request_id,profit_settlement_id,allocated_usd)
      values(v_request_id,v_settlement.id,v_take);
      v_remaining := v_remaining-v_take;
      if v_evidence_url is null then v_evidence_url := v_settlement.evidence_url; end if;
    end if;
    exit when v_remaining <= 0;
  end loop;
  if v_remaining > 0 then
    raise exception 'Insufficient verified, unallocated mining profit' using errcode = '22023';
  end if;

  -- No referral/owner commission ledger writes here. Settlement processing owns those entries.
  insert into public.crypto_audit_events(actor_user_id,action,target_type,target_id,metadata)
  values(v_member,'mining_profit_withdrawal_requested',
    'crypto_mining_profit_withdrawal_requests',v_request_id::text,
    jsonb_build_object('request_reference',p_request_reference,
      'source_profit_usd',p_source_profit_usd,'referral_commission_usd',v_referral_amount,
      'platform_commission_usd',v_platform_amount,'member_profit_usd',v_member_amount,
      'payout_currency',p_payout_currency,'payout_amount',v_payout_amount,
      'settlement_evidence_present',v_evidence_url is not null));
  return jsonb_build_object('ok',true,'withdrawal_request_id',v_request_id,'status','pending',
    'source_profit_usd',p_source_profit_usd,'referral_commission_usd',v_referral_amount,
    'platform_commission_usd',v_platform_amount,'member_profit_usd',v_member_amount,
    'payout_currency',p_payout_currency,'payout_amount',v_payout_amount,
    'conversion_quote_id',v_quote.id);
end;
$function$;



-- Rejection releases only the withdrawal reservation. It never mutates settled commissions.
create or replace function public.admin_review_crypto_mining_profit_withdrawal(
  p_withdrawal_request_id uuid,
  p_decision text,
  p_provider_payout_reference text default null,
  p_payout_evidence_url text default null,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_request public.crypto_mining_profit_withdrawal_requests%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_withdrawal_request_id is null or p_decision not in ('approve','reject') then
    raise exception 'Only approve or reject are currently permitted; paid requires independent provider verification' using errcode = '22023';
  end if;
  select * into v_request from public.crypto_mining_profit_withdrawal_requests
  where id = p_withdrawal_request_id for update;
  if not found then raise exception 'Mining withdrawal request not found' using errcode = 'P0002'; end if;
  if v_request.member_user_id = v_actor then
    raise exception 'Admins cannot review their own mining withdrawal requests' using errcode = '42501';
  end if;
  if p_decision = 'approve' then
    if v_request.status = 'approved' then
      return jsonb_build_object('ok',true,'status','approved','idempotent_replay',true);
    end if;
    if v_request.status <> 'pending' then raise exception 'Only pending requests can be approved' using errcode = '55000'; end if;
    update public.crypto_mining_profit_withdrawal_requests
    set status='approved',reviewed_by=v_actor,reviewed_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
    where id=v_request.id;
  else
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok',true,'status','rejected','idempotent_replay',true);
    end if;
    if v_request.status not in ('pending','approved') then raise exception 'Only pending or approved requests can be rejected' using errcode = '55000'; end if;
    update public.crypto_mining_profit_withdrawal_requests
    set status='rejected',reviewed_by=v_actor,reviewed_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
    where id=v_request.id;
    -- Rejected allocations stop counting as reserved through the request status predicate.
  end if;
  insert into public.crypto_audit_events(actor_user_id,action,target_type,target_id,metadata)
  values(v_actor,case when p_decision='approve' then 'mining_profit_withdrawal_approved' else 'mining_profit_withdrawal_rejected' end,
    'crypto_mining_profit_withdrawal_requests',v_request.id::text,
    jsonb_build_object('request_reference',v_request.request_reference,'member_user_id',v_request.member_user_id,
      'decision',p_decision,'payout_currency',v_request.payout_currency,'payout_amount',v_request.payout_amount));
  return jsonb_build_object('ok',true,'withdrawal_request_id',v_request.id,
    'status',case when p_decision='approve' then 'approved' else 'rejected' end);
end;
$function$;


commit;
