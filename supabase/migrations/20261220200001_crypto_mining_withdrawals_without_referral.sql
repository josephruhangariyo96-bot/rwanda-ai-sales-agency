-- Allow legitimate verified mining-profit withdrawals without referral attribution.
-- With referrer: 5% referral / 15% platform / 80% member.
-- Without referrer: 0% referral / 15% platform / 85% member.
-- This migration changes policy only; it does not mutate production balances or payouts.

alter table public.crypto_mining_profit_withdrawal_requests
  alter column referrer_user_id drop not null;

alter table public.crypto_mining_profit_withdrawal_requests
  drop constraint if exists crypto_mining_profit_withdrawal_requests_referral_commission_usd_check,
  drop constraint if exists crypto_mining_profit_withdrawal_split_check;

alter table public.crypto_mining_profit_withdrawal_requests
  add constraint crypto_mining_profit_withdrawal_requests_referral_commission_usd_check
    check (referral_commission_usd >= 0),
  add constraint crypto_mining_profit_withdrawal_requests_crypto_mining_profit_withdrawal_split_check
    check (
      referral_commission_usd = round(source_profit_usd * case when referrer_user_id is null then 0 else 0.05 end, 8)
      and platform_commission_usd = round(source_profit_usd * 0.15, 8)
      and member_profit_usd = round(source_profit_usd * case when referrer_user_id is null then 0.85 else 0.80 end, 8)
    );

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
set search_path = ''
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

  if p_source_profit_usd is null
    or p_source_profit_usd <= 0
    or p_source_profit_usd::text in ('NaN','Infinity','-Infinity')
    or p_source_profit_usd <> round(p_source_profit_usd, 8) then
    raise exception 'Enter a positive mining profit amount with at most 8 decimal places'
      using errcode = '22023';
  end if;
  if p_payout_currency is null or p_payout_currency not in ('RWF','USDT')
    or p_payout_method is null
    or (p_payout_currency = 'RWF' and p_payout_method <> 'momo')
    or (p_payout_currency = 'USDT' and p_payout_method <> 'usdt_trc20')
    or length(v_destination) < 6 or length(v_destination) > 200 then
    raise exception 'Choose a valid MTN MoMo/RWF or USDT TRC20 destination'
      using errcode = '22023';
  end if;
  if p_payout_method = 'usdt_trc20'
    and v_destination !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' then
    raise exception 'Enter a valid USDT TRC20 address' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_reference::text, 0)
  );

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
      raise exception 'Withdrawal reference already used for different request details'
        using errcode = '22023';
    end if;
    return jsonb_build_object(
      'ok', true,
      'withdrawal_request_id', v_existing.id,
      'status', v_existing.status,
      'idempotent_replay', true
    );
  end if;

  select a.referrer_user_id into v_referrer
  from public.crypto_referral_attributions a
  where a.referred_user_id = v_member
  for share;

  if v_referrer = v_member then
    v_referrer := null;
  end if;

  select s.owner_user_id into v_owner
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true
  for share;

  if v_owner is null or v_owner = v_member then
    raise exception 'The platform owner beneficiary is not configured'
      using errcode = '55000';
  end if;

  select * into v_quote
  from public.wallet_conversion_quotes q
  where q.id = p_conversion_quote_id
    and q.source_currency = 'USD'
    and q.target_currency = p_payout_currency
    and q.active = true
    and q.valid_until > now()
  for share;

  if not found then
    raise exception 'A current valid USD conversion quote is required'
      using errcode = '55000';
  end if;

  v_scale := case when p_payout_currency = 'RWF' then 0 else 6 end;
  v_referral_amount := case when v_referrer is null then 0 else round(p_source_profit_usd * 0.05, 8) end;
  v_platform_amount := round(p_source_profit_usd * 0.15, 8);
  v_member_amount := case
    when v_referrer is null then round(p_source_profit_usd * 0.85, 8)
    else round(p_source_profit_usd * 0.80, 8)
  end;
  v_payout_amount := round(v_member_amount * v_quote.rate, v_scale);

  if v_platform_amount <= 0 or v_member_amount <= 0 then
    raise exception 'Mining profit amount is too small to allocate the commission split'
      using errcode = '22023';
  end if;
  if v_payout_amount <= 0 then
    raise exception 'The converted member payout must be positive'
      using errcode = '22023';
  end if;

  insert into public.crypto_mining_profit_withdrawal_requests (
    request_reference, member_user_id, referrer_user_id, owner_user_id,
    source_profit_usd, referral_commission_usd, platform_commission_usd,
    member_profit_usd, payout_currency, payout_method, payout_destination,
    payout_amount, conversion_quote_id, conversion_rate,
    conversion_source_label, conversion_source_url, conversion_valid_until
  )
  values (
    p_request_reference, v_member, v_referrer, v_owner,
    p_source_profit_usd, v_referral_amount, v_platform_amount,
    v_member_amount, p_payout_currency, p_payout_method, v_destination,
    v_payout_amount, v_quote.id, v_quote.rate,
    v_quote.source_label, v_quote.source_url, v_quote.valid_until
  )
  returning id into v_request_id;

  v_remaining := p_source_profit_usd;

  -- Lock eligible settlements in stable order, then reserve only the unallocated remainder.
  for v_settlement in
    select s.id, s.net_profit_usd, s.evidence_url
    from public.crypto_mining_profit_settlements s
    where s.member_user_id = v_member
      and s.net_profit_usd is not null
      and s.net_profit_usd > 0
      and s.verified_at is not null
      and s.verified_by is not null
    order by s.verified_at, s.id
    for update
  loop
    select coalesce(sum(a.allocated_usd), 0)
      into v_reserved
    from public.crypto_mining_profit_withdrawal_allocations a
    join public.crypto_mining_profit_withdrawal_requests r
      on r.id = a.withdrawal_request_id
    where a.profit_settlement_id = v_settlement.id
      and r.status in ('pending','approved','paid');

    v_available := greatest(v_settlement.net_profit_usd - v_reserved, 0);
    if v_available > 0 then
      v_take := least(v_remaining, v_available);
      insert into public.crypto_mining_profit_withdrawal_allocations (
        withdrawal_request_id, profit_settlement_id, allocated_usd
      ) values (v_request_id, v_settlement.id, v_take);
      v_remaining := v_remaining - v_take;
      if v_evidence_url is null then
        v_evidence_url := v_settlement.evidence_url;
      end if;
    end if;
    exit when v_remaining <= 0;
  end loop;

  if v_remaining > 0 then
    raise exception 'Insufficient verified, unallocated mining profit'
      using errcode = '22023';
  end if;

  if v_referrer is not null then
    insert into public.crypto_referral_commissions (
      referrer_user_id, referred_user_id, source_provider, provider_event_id,
      gross_verified_amount, commission_rate, commission_amount, asset,
      status, evidence_url
    )
    values (
      v_referrer, v_member, 'crypto_harvest_hub_withdrawal',
      p_request_reference::text, p_source_profit_usd, 5,
      v_referral_amount, 'USD', 'pending', v_evidence_url
    );
  end if;

  insert into public.owner_commission_ledger (
    owner_user_id, module_key, source_table, source_id, member_user_id,
    gross_amount, eligible_net_amount, commission_rate_bps,
    commission_amount, currency, status, evidence
  )
  values (
    v_owner, 'crypto_harvest_hub',
    'crypto_mining_profit_withdrawal_requests', v_request_id, v_member,
    p_source_profit_usd, p_source_profit_usd, 1500,
    v_platform_amount, 'USD', 'pending',
    jsonb_build_object(
      'withdrawal_request_reference', p_request_reference,
      'referrer_user_id', v_referrer,
      'member_payout_usd', v_member_amount,
      'payout_currency', p_payout_currency,
      'payout_amount', v_payout_amount,
      'conversion_quote_id', v_quote.id,
      'provider_profit_evidence_url', v_evidence_url
    )
  );

  insert into public.crypto_audit_events (
    actor_user_id, action, target_type, target_id, metadata
  ) values (
    v_member, 'mining_profit_withdrawal_requested',
    'crypto_mining_profit_withdrawal_requests', v_request_id::text,
    jsonb_build_object(
      'request_reference', p_request_reference,
      'source_profit_usd', p_source_profit_usd,
      'referral_commission_usd', v_referral_amount,
      'referrer_user_id', v_referrer,
      'platform_commission_usd', v_platform_amount,
      'member_profit_usd', v_member_amount,
      'payout_currency', p_payout_currency,
      'payout_amount', v_payout_amount
    )
  );

  return jsonb_build_object(
    'ok', true,
    'withdrawal_request_id', v_request_id,
    'status', 'pending',
    'source_profit_usd', p_source_profit_usd,
    'referral_commission_usd', v_referral_amount,
    'referrer_user_id', v_referrer,
    'platform_commission_usd', v_platform_amount,
    'member_profit_usd', v_member_amount,
    'payout_currency', p_payout_currency,
    'payout_amount', v_payout_amount,
    'conversion_quote_id', v_quote.id
  );
end;
$function$;


revoke all on function public.crypto_mining_submit_profit_withdrawal(
  uuid, numeric, text, text, text, uuid
) from public, anon;
grant execute on function public.crypto_mining_submit_profit_withdrawal(
  uuid, numeric, text, text, text, uuid
) to authenticated;

comment on function public.crypto_mining_submit_profit_withdrawal(
  uuid, numeric, text, text, text, uuid
) is
  'Member-only atomic mining-profit withdrawal. With referral: 5/15/80; without referral: 0/15/85. Locks provider-evidenced net-profit settlements, reserves them, and records commissions only when eligible. Does not touch general wallet balances.';


-- Keep the admin payout-review path compatible with withdrawals that have no referrer.
-- A member payout settles only the member withdrawal. Referral and owner
-- commissions remain approved ledger credits until their own beneficiaries are paid.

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
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_request public.crypto_mining_profit_withdrawal_requests%rowtype;
  v_reference text := btrim(coalesce(p_provider_payout_reference, ''));
  v_evidence text := btrim(coalesce(p_payout_evidence_url, ''));
  v_rows integer;
begin
  if v_actor is null
    or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_withdrawal_request_id is null
    or p_decision is null
    or p_decision not in ('approve','reject','paid') then
    raise exception 'A valid withdrawal request and decision are required'
      using errcode = '22023';
  end if;

  select * into v_request
  from public.crypto_mining_profit_withdrawal_requests
  where id = p_withdrawal_request_id
  for update;

  if not found then
    raise exception 'Mining withdrawal request not found' using errcode = 'P0002';
  end if;

  if p_decision = 'approve' then
    if v_request.status = 'approved' then
      return jsonb_build_object('ok', true, 'status', 'approved', 'idempotent_replay', true);
    end if;
    if v_request.status <> 'pending' then
      raise exception 'Only pending mining withdrawals can be approved'
        using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status = 'approved', reviewed_by = v_actor, reviewed_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note,''),2000),'')
    where id = v_request.id;

    update public.crypto_referral_commissions
    set status = 'approved', verified_by = v_actor, verified_at = now()
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and status = 'pending';

    update public.owner_commission_ledger
    set status = 'approved', approved_at = now()
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status = 'pending';

  elsif p_decision = 'reject' then
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok', true, 'status', 'rejected', 'idempotent_replay', true);
    end if;
    if v_request.status not in ('pending','approved') then
      raise exception 'Only pending or approved mining withdrawals can be rejected'
        using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status = 'rejected', reviewed_by = v_actor, reviewed_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note,''),2000),'')
    where id = v_request.id;

    update public.crypto_referral_commissions
    set status = 'reversed'
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and status in ('pending','approved');

    update public.owner_commission_ledger
    set status = 'reversed', reversed_at = now()
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status in ('pending','approved');

  else
    if v_request.status = 'paid'
      and v_request.provider_payout_reference = v_reference
      and v_request.payout_evidence_url = v_evidence then
      return jsonb_build_object('ok', true, 'status', 'paid', 'idempotent_replay', true);
    end if;
    if v_request.status <> 'approved'
      or length(v_reference) not between 3 and 180
      or v_evidence !~ '^https://'
      or length(v_evidence) not between 10 and 2000 then
      raise exception 'Approved request, payout reference and HTTPS evidence are required'
        using errcode = '22023';
    end if;

    -- The external transfer in this action pays the member only. Do not mark
    -- referral or owner commissions as externally paid with the member's payout
    -- reference. Keep those credits approved and available in their own ledgers.
    select count(*) into v_rows
    from public.crypto_referral_commissions
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and referred_user_id = v_request.member_user_id
      and referrer_user_id = v_request.referrer_user_id
      and status = 'approved';
    if v_request.referrer_user_id is null then
      if v_rows <> 0 then
        raise exception 'Expected no referral commission without a referrer; found %', v_rows
          using errcode = '55000';
      end if;
    elsif v_rows <> 1 then
      raise exception 'Expected exactly one approved referral commission; found %', v_rows
        using errcode = '55000';
    end if;

    select count(*) into v_rows
    from public.owner_commission_ledger
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status = 'approved';
    if v_rows <> 1 then
      raise exception 'Expected exactly one approved owner commission; found %', v_rows
        using errcode = '55000';
    end if;

    update public.owner_commission_ledger
    set evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object(
      'member_withdrawal_status', 'paid',
      'member_withdrawal_payout_reference', v_reference,
      'member_withdrawal_payout_evidence_url', v_evidence,
      'member_withdrawal_paid_at', now()
    )
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status = 'approved';

    update public.crypto_mining_profit_withdrawal_requests
    set status = 'paid',
        provider_payout_reference = v_reference,
        payout_evidence_url = v_evidence,
        paid_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note,''),2000),'')
    where id = v_request.id;
  end if;

  insert into public.crypto_audit_events (
    actor_user_id, action, target_type, target_id, metadata
  ) values (
    v_actor, 'mining_profit_withdrawal_' ||
      case when p_decision = 'paid' then 'paid' else p_decision || 'd' end,
    'crypto_mining_profit_withdrawal_requests', v_request.id::text,
    jsonb_build_object(
      'request_reference', v_request.request_reference,
      'member_user_id', v_request.member_user_id,
      'decision', p_decision,
      'payout_currency', v_request.payout_currency,
      'payout_amount', v_request.payout_amount,
      'provider_payout_reference', case when p_decision = 'paid' then v_reference else null end
    )
  );

  return jsonb_build_object(
    'ok', true,
    'withdrawal_request_id', v_request.id,
    'status', case when p_decision = 'paid' then 'paid' else p_decision || 'd' end
  );
end;
$function$;

revoke all on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) from public, anon;
grant execute on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) to authenticated;

comment on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) is
  'Admin-only approval, rejection or evidence-backed payout confirmation for mining-specific withdrawals. A member payout marks only the member withdrawal paid; approved referral and owner commission credits remain separately available until their own beneficiaries are paid. Rejection reverses pending commissions; paid requests remain reserved.';
