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

commit;
