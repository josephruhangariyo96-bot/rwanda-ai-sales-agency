-- Crypto Harvest Hub: reserve only verified realized mining profit at withdrawal.
-- Split is applied once, at withdrawal request: 5% referral, 15% platform, 80% member.
-- This is a mining-specific ledger; it never uses or mutates the general wallet balance.

create table if not exists public.crypto_mining_profit_withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  request_reference uuid not null unique,
  member_user_id uuid not null references auth.users(id) on delete restrict,
  referrer_user_id uuid not null references auth.users(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  source_profit_usd numeric(20,8) not null check (source_profit_usd > 0),
  referral_commission_usd numeric(20,8) not null check (referral_commission_usd > 0),
  platform_commission_usd numeric(20,8) not null check (platform_commission_usd > 0),
  member_profit_usd numeric(20,8) not null check (member_profit_usd > 0),
  payout_currency text not null check (payout_currency in ('RWF','USDT')),
  payout_method text not null check (
    (payout_currency = 'RWF' and payout_method = 'momo')
    or (payout_currency = 'USDT' and payout_method = 'usdt_trc20')
  ),
  payout_destination text not null check (length(btrim(payout_destination)) between 6 and 200),
  payout_amount numeric(20,6) not null check (payout_amount > 0),
  conversion_quote_id uuid not null references public.wallet_conversion_quotes(id) on delete restrict,
  conversion_rate numeric(24,12) not null check (conversion_rate > 0),
  conversion_source_label text not null,
  conversion_source_url text not null check (conversion_source_url ~ '^https://'),
  conversion_valid_until timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending','approved','paid','rejected','cancelled')),
  provider_payout_reference text,
  payout_evidence_url text,
  admin_note text,
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  constraint crypto_mining_profit_withdrawal_split_check check (
    referral_commission_usd = round(source_profit_usd * 0.05, 8)
    and platform_commission_usd = round(source_profit_usd * 0.15, 8)
    and member_profit_usd = round(source_profit_usd * 0.80, 8)
  ),
  constraint crypto_mining_profit_withdrawal_paid_evidence_check check (
    status <> 'paid'
    or (
      provider_payout_reference is not null
      and length(btrim(provider_payout_reference)) between 3 and 180
      and payout_evidence_url is not null
      and payout_evidence_url ~ '^https://'
      and paid_at is not null
    )
  )
);

create table if not exists public.crypto_mining_profit_withdrawal_allocations (
  id uuid primary key default gen_random_uuid(),
  withdrawal_request_id uuid not null
    references public.crypto_mining_profit_withdrawal_requests(id) on delete restrict,
  profit_settlement_id uuid not null
    references public.crypto_mining_profit_settlements(id) on delete restrict,
  allocated_usd numeric(20,8) not null check (allocated_usd > 0),
  created_at timestamptz not null default now(),
  unique (withdrawal_request_id, profit_settlement_id)
);

create index if not exists crypto_mining_profit_withdrawal_member_created_idx
  on public.crypto_mining_profit_withdrawal_requests(member_user_id, created_at desc);
create index if not exists crypto_mining_profit_withdrawal_status_created_idx
  on public.crypto_mining_profit_withdrawal_requests(status, created_at);
create index if not exists crypto_mining_profit_withdrawal_allocations_settlement_idx
  on public.crypto_mining_profit_withdrawal_allocations(profit_settlement_id);

alter table public.crypto_mining_profit_withdrawal_requests enable row level security;
alter table public.crypto_mining_profit_withdrawal_allocations enable row level security;

drop policy if exists crypto_mining_profit_withdrawal_member_admin_select
  on public.crypto_mining_profit_withdrawal_requests;
create policy crypto_mining_profit_withdrawal_member_admin_select
  on public.crypto_mining_profit_withdrawal_requests
  for select to authenticated
  using (
    member_user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

drop policy if exists crypto_mining_profit_withdrawal_allocations_member_admin_select
  on public.crypto_mining_profit_withdrawal_allocations;
create policy crypto_mining_profit_withdrawal_allocations_member_admin_select
  on public.crypto_mining_profit_withdrawal_allocations
  for select to authenticated
  using (
    exists (
      select 1
      from public.crypto_mining_profit_withdrawal_requests r
      where r.id = withdrawal_request_id
        and (
          r.member_user_id = (select auth.uid())
          or public.has_role((select auth.uid()), 'admin'::public.app_role)
        )
    )
  );

revoke all on public.crypto_mining_profit_withdrawal_requests
  from public, anon, authenticated;
revoke all on public.crypto_mining_profit_withdrawal_allocations
  from public, anon, authenticated;
grant select on public.crypto_mining_profit_withdrawal_requests to authenticated;
grant select on public.crypto_mining_profit_withdrawal_allocations to authenticated;
grant all on public.crypto_mining_profit_withdrawal_requests to service_role;
grant all on public.crypto_mining_profit_withdrawal_allocations to service_role;

comment on table public.crypto_mining_profit_withdrawal_requests is
  'Mining-only external withdrawal requests. Reserves verified net profit and records the 5/15/80 split; does not touch general wallet balances.';
comment on table public.crypto_mining_profit_withdrawal_allocations is
  'Immutable source-settlement reservations for mining withdrawals. Pending, approved and paid requests reserve profit; rejected/cancelled requests release it.';

-- Persist realized net profit when an administrator records provider-backed settlement evidence.
create or replace function public.admin_record_crypto_mining_profit_settlement(
  p_purchase_request_id uuid,
  p_provider_payout_reference text,
  p_gross_profit_usd numeric,
  p_verified_costs_usd numeric,
  p_evidence_url text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_member_user_id uuid;
  v_request_status text;
  v_contract_reference text;
  v_net_profit_usd numeric(20,8);
  v_id uuid;
begin
  if v_actor is null
    or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_purchase_request_id is null
    or p_gross_profit_usd is null
    or p_verified_costs_usd is null
    or p_gross_profit_usd::text in ('NaN', 'Infinity', '-Infinity')
    or p_verified_costs_usd::text in ('NaN', 'Infinity', '-Infinity')
    or p_gross_profit_usd <= p_verified_costs_usd
    or p_verified_costs_usd < 0 then
    raise exception 'Gross profit and verified costs must produce positive net profit'
      using errcode = '22023';
  end if;

  if p_provider_payout_reference is null
    or length(btrim(p_provider_payout_reference)) not between 3 and 180
    or p_evidence_url is null
    or p_evidence_url !~ '^https://'
    or length(btrim(p_evidence_url)) not between 10 and 2000 then
    raise exception 'A valid provider payout reference and HTTPS evidence URL are required'
      using errcode = '22023';
  end if;

  select r.user_id, r.status, r.provider_contract_reference
    into v_member_user_id, v_request_status, v_contract_reference
  from public.crypto_mining_purchase_requests r
  where r.id = p_purchase_request_id
  for update;

  if v_member_user_id is null
    or v_request_status not in ('active', 'completed')
    or v_contract_reference is null then
    raise exception 'Only an activated provider-backed mining contract can receive profit'
      using errcode = '55000';
  end if;

  if not exists (
    select 1
    from public.crypto_mining_contract_payments p
    where p.purchase_request_id = p_purchase_request_id
      and p.user_id = v_member_user_id
      and p.status = 'verified'
  ) then
    raise exception 'A verified contract purchase payment is required'
      using errcode = '55000';
  end if;

  v_net_profit_usd := round(p_gross_profit_usd - p_verified_costs_usd, 8);

  insert into public.crypto_mining_profit_settlements (
    purchase_request_id,
    member_user_id,
    provider_payout_reference,
    gross_profit_usd,
    verified_costs_usd,
    net_profit_usd,
    evidence_url,
    verified_by
  )
  values (
    p_purchase_request_id,
    v_member_user_id,
    btrim(p_provider_payout_reference),
    p_gross_profit_usd,
    p_verified_costs_usd,
    v_net_profit_usd,
    btrim(p_evidence_url),
    v_actor
  )
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.admin_record_crypto_mining_profit_settlement(
  uuid, text, numeric, numeric, text
) from public, anon;
grant execute on function public.admin_record_crypto_mining_profit_settlement(
  uuid, text, numeric, numeric, text
) to authenticated;

comment on function public.admin_record_crypto_mining_profit_settlement(
  uuid, text, numeric, numeric, text
) is
  'Admin-only provider-evidenced realized mining settlement. Persists net_profit_usd as gross less verified costs; does not credit member wallets or owner commissions. Allocation occurs only through the mining-specific withdrawal RPC.';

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

  if v_referrer is null or v_referrer = v_member then
    raise exception 'A valid referral attribution is required before mining-profit withdrawal'
      using errcode = '55000';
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
  v_referral_amount := round(p_source_profit_usd * 0.05, 8);
  v_platform_amount := round(p_source_profit_usd * 0.15, 8);
  v_member_amount := round(p_source_profit_usd * 0.80, 8);
  v_payout_amount := round(v_member_amount * v_quote.rate, v_scale);

  if v_referral_amount <= 0 or v_platform_amount <= 0 then
    raise exception 'Mining profit amount is too small to allocate the full commission split'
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

comment on function public.crypto_mining_submit_profit_withdrawal(
  uuid, numeric, text, text, text, uuid
) is
  'Member-only atomic mining-profit withdrawal. Locks provider-evidenced net-profit settlements, reserves them, and records 5% referral + 15% owner + 80% member split. Requires referral attribution and a live USD conversion quote; does not touch general wallet balances.';
comment on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) is
  'Admin-only approval, rejection or evidence-backed payout confirmation for mining-specific withdrawal requests. Rejection reverses pending commission records and releases reserved profit; paid requests remain reserved.';
