-- Mining commissions are allocated exactly once when provider-backed net profit is verified.
-- Referrer present: owner 15%, referrer 5%, member 80%.
-- No valid referrer: owner 20%, member 80%.
-- Withdrawals reserve only the member's already-allocated share; they never calculate commissions.

begin;

-- Replace the legacy generated 20/80 columns with persisted settlement allocations.
alter table public.crypto_mining_profit_settlements
  alter column owner_commission_usd drop expression,
  alter column member_profit_usd drop expression;

alter table public.crypto_mining_profit_settlements
  alter column owner_commission_usd set not null,
  alter column member_profit_usd set not null;

alter table public.crypto_mining_profit_settlements
  drop constraint if exists crypto_mining_profit_settlements_owner_commission_usd_check,
  drop constraint if exists crypto_mining_profit_settlements_member_profit_usd_check,
  add constraint crypto_mining_profit_settlements_allocation_check
    check (
      owner_commission_usd >= 0
      and member_profit_usd > 0
      and round(owner_commission_usd + member_profit_usd, 8) <= net_profit_usd
    );

-- Withdrawals represent the member's already-allocated share, not gross/net provider profit.
alter table public.crypto_mining_profit_withdrawal_requests
  alter column referrer_user_id drop not null;

alter table public.crypto_mining_profit_withdrawal_requests
  drop constraint if exists crypto_mining_profit_withdrawal_r_platform_commission_usd_check,
  drop constraint if exists crypto_mining_profit_withdrawal_r_referral_commission_usd_check,
  drop constraint if exists crypto_mining_profit_withdrawal_split_check,
  add constraint crypto_mining_profit_withdrawal_zero_new_commissions_check
    check (
      referral_commission_usd = 0
      and platform_commission_usd = 0
      and member_profit_usd = source_profit_usd
    );

comment on column public.crypto_mining_profit_withdrawal_requests.source_profit_usd is
  'Requested member-owned share in USD, already net of owner/referrer commissions at settlement; never caller-trusted without matching settlement allocations.';

-- Do not attach the obsolete trigger/function that used global owner settings and the
-- unsupported wallet entry_type=mining_profit.
drop trigger if exists crypto_mining_profit_owner_commission
  on public.crypto_mining_profit_settlements;

create or replace function public.capture_crypto_mining_profit_owner_commission()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner uuid;
  v_referrer uuid;
  v_expected_owner numeric(24,8);
  v_expected_referral numeric(24,8);
  v_expected_member numeric(24,8);
  v_rate_bps integer;
begin
  select s.owner_user_id into v_owner
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true;

  if v_owner is null or v_owner = new.member_user_id then
    raise exception 'A distinct active platform owner is required for mining settlement'
      using errcode = '55000';
  end if;

  -- A referral is eligible only while the referrer account is confirmed,
  -- not deleted or currently banned, and its original referral code still exists.
  select a.referrer_user_id into v_referrer
  from public.crypto_referral_attributions a
  join auth.users u on u.id = a.referrer_user_id
  join public.crypto_referral_codes c
    on c.user_id = a.referrer_user_id
   and c.referral_code = a.referral_code
  where a.referred_user_id = new.member_user_id
    and a.referrer_user_id <> new.member_user_id
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
  order by a.created_at
  limit 1;

  if v_referrer is null then
    v_rate_bps := 2000;
    v_expected_owner := round(new.net_profit_usd * 0.20, 8);
    v_expected_referral := 0;
  else
    v_rate_bps := 1500;
    v_expected_owner := round(new.net_profit_usd * 0.15, 8);
    v_expected_referral := round(new.net_profit_usd * 0.05, 8);
  end if;

  v_expected_member := round(new.net_profit_usd - v_expected_owner - v_expected_referral, 8);

  if v_expected_owner <= 0 or v_expected_member <= 0 then
    raise exception 'Verified net mining profit is too small to allocate positive owner and member shares'
      using errcode = '22023';
  end if;

  if new.owner_commission_usd is distinct from v_expected_owner
    or new.member_profit_usd is distinct from v_expected_member then
    raise exception 'Mining settlement allocation does not match the verified referral split'
      using errcode = '23514';
  end if;

  insert into public.owner_commission_ledger (
    owner_user_id, module_key, source_table, source_id, member_user_id,
    gross_amount, eligible_net_amount, commission_rate_bps,
    commission_amount, currency, status, evidence
  ) values (
    v_owner, 'crypto_harvest_hub', 'crypto_mining_profit_settlements',
    new.id, new.member_user_id, new.gross_profit_usd, new.net_profit_usd,
    v_rate_bps, new.owner_commission_usd, 'USD', 'pending',
    jsonb_build_object(
      'purchase_request_id', new.purchase_request_id,
      'provider_payout_reference', new.provider_payout_reference,
      'verified_costs_usd', new.verified_costs_usd,
      'member_profit_usd', new.member_profit_usd,
      'referrer_user_id', v_referrer,
      'evidence_url', new.evidence_url,
      'verified_by', new.verified_by,
      'verified_at', new.verified_at,
      'commission_basis', 'verified_net_mining_profit_only'
    )
  );

  if v_referrer is not null and v_expected_referral > 0 then
    insert into public.crypto_referral_commissions (
      referrer_user_id, referred_user_id, source_provider, provider_event_id,
      gross_verified_amount, commission_rate, commission_amount, asset,
      status, evidence_url, verified_by, verified_at
    ) values (
      v_referrer, new.member_user_id, 'crypto_harvest_hub_settlement',
      new.provider_payout_reference, new.net_profit_usd, 5,
      v_expected_referral, 'USD', 'pending', new.evidence_url,
      new.verified_by, new.verified_at
    );
  end if;

  -- The member's share remains in the mining-specific settlement ledger.
  -- Do not duplicate-credit the general wallet: mining withdrawals reserve these
  -- settlement allocations directly, so a wallet credit would enable double spending.

  return new;
end;
$function$;

drop trigger if exists crypto_mining_profit_owner_commission
  on public.crypto_mining_profit_settlements;
create trigger crypto_mining_profit_owner_commission
after insert on public.crypto_mining_profit_settlements
for each row execute function public.capture_crypto_mining_profit_owner_commission();

revoke all on function public.capture_crypto_mining_profit_owner_commission()
  from public, anon, authenticated;


-- Member mining balance is a dedicated view over settled member shares minus active reservations.
-- It is not mixed into the general wallet ledger, preventing double-spend across withdrawal paths.
create or replace view public.crypto_mining_member_profit_balances
with (security_invoker = true)
as
with earned as (
  select s.member_user_id, s.currency,
    sum(s.member_profit_usd)::numeric(24,8) as settled_member_profit_usd
  from public.crypto_mining_profit_settlements s
  group by s.member_user_id, s.currency
), reserved as (
  select s.member_user_id, s.currency,
    sum(a.allocated_usd)::numeric(24,8) as reserved_member_profit_usd
  from public.crypto_mining_profit_withdrawal_allocations a
  join public.crypto_mining_profit_withdrawal_requests r on r.id=a.withdrawal_request_id
  join public.crypto_mining_profit_settlements s on s.id=a.profit_settlement_id
  where r.status in ('pending','approved','paid')
  group by s.member_user_id, s.currency
)
select e.member_user_id, e.currency, e.settled_member_profit_usd,
  coalesce(r.reserved_member_profit_usd,0)::numeric(24,8) as reserved_member_profit_usd,
  greatest(e.settled_member_profit_usd-coalesce(r.reserved_member_profit_usd,0),0)::numeric(24,8)
    as available_member_profit_usd
from earned e
left join reserved r on r.member_user_id=e.member_user_id and r.currency=e.currency;

revoke all on public.crypto_mining_member_profit_balances from public, anon;
grant select on public.crypto_mining_member_profit_balances to authenticated;
comment on view public.crypto_mining_member_profit_balances is
  'Mining-only member balance: verified settlement member shares less pending, approved and paid withdrawal allocations. Kept separate from general wallet to prevent double spending.';

-- Admin-only settlement RPC. Provider event replay is idempotent only when the
-- original payload matches exactly; conflicting reuse is rejected.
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
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_member uuid;
  v_request_status text;
  v_contract_reference text;
  v_owner uuid;
  v_referrer uuid;
  v_net numeric(24,8);
  v_owner_amount numeric(24,8);
  v_referral_amount numeric(24,8);
  v_member_amount numeric(24,8);
  v_existing public.crypto_mining_profit_settlements%rowtype;
  v_id uuid;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_purchase_request_id is null
    or p_gross_profit_usd is null
    or p_verified_costs_usd is null
    or p_gross_profit_usd::text in ('NaN','Infinity','-Infinity')
    or p_verified_costs_usd::text in ('NaN','Infinity','-Infinity')
    or p_gross_profit_usd <= p_verified_costs_usd
    or p_verified_costs_usd < 0 then
    raise exception 'Gross profit and verified costs must produce positive net profit'
      using errcode = '22023';
  end if;

  if p_provider_payout_reference is null
    or length(btrim(p_provider_payout_reference)) not between 3 and 180
    or p_evidence_url is null or p_evidence_url !~ '^https://'
    or length(btrim(p_evidence_url)) not between 10 and 2000 then
    raise exception 'Valid provider payout reference and HTTPS evidence are required'
      using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(btrim(p_provider_payout_reference), 0)
  );

  select * into v_existing
  from public.crypto_mining_profit_settlements
  where provider_payout_reference = btrim(p_provider_payout_reference)
  for update;

  if found then
    if v_existing.purchase_request_id = p_purchase_request_id
      and v_existing.gross_profit_usd = p_gross_profit_usd
      and v_existing.verified_costs_usd = p_verified_costs_usd
      and v_existing.evidence_url = btrim(p_evidence_url) then
      return v_existing.id;
    end if;
    raise exception 'Provider payout reference already exists with different settlement details'
      using errcode = '23505';
  end if;

  select r.user_id, r.status, r.provider_contract_reference
    into v_member, v_request_status, v_contract_reference
  from public.crypto_mining_purchase_requests r
  where r.id = p_purchase_request_id
  for update;

  if v_member is null or v_request_status not in ('active','completed')
    or v_contract_reference is null then
    raise exception 'Only an activated provider-backed mining contract can receive profit'
      using errcode = '55000';
  end if;

  if not exists (
    select 1 from public.crypto_mining_contract_payments p
    where p.purchase_request_id = p_purchase_request_id
      and p.user_id = v_member and p.status = 'verified'
  ) then
    raise exception 'A verified contract purchase payment is required'
      using errcode = '55000';
  end if;

  select s.owner_user_id into v_owner
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true
  for share;

  if v_owner is null or v_owner = v_member then
    raise exception 'A distinct active platform owner beneficiary is required'
      using errcode = '55000';
  end if;

  -- Use the exact same eligibility rule as the settlement trigger so the
  -- stored allocation and commission ledger cannot disagree.
  select a.referrer_user_id into v_referrer
  from public.crypto_referral_attributions a
  join auth.users u on u.id = a.referrer_user_id
  join public.crypto_referral_codes c
    on c.user_id = a.referrer_user_id
   and c.referral_code = a.referral_code
  where a.referred_user_id = v_member
    and a.referrer_user_id <> v_member
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
  order by a.created_at
  limit 1
  for share of a, u, c;

  v_net := round(p_gross_profit_usd - p_verified_costs_usd, 8);
  if v_referrer is null then
    v_owner_amount := round(v_net * 0.20, 8);
    v_referral_amount := 0;
  else
    v_owner_amount := round(v_net * 0.15, 8);
    v_referral_amount := round(v_net * 0.05, 8);
  end if;
  v_member_amount := round(v_net - v_owner_amount - v_referral_amount, 8);

  insert into public.crypto_mining_profit_settlements (
    purchase_request_id, member_user_id, provider_payout_reference,
    gross_profit_usd, verified_costs_usd, owner_commission_usd,
    member_profit_usd, evidence_url, verified_by
  ) values (
    p_purchase_request_id, v_member, btrim(p_provider_payout_reference),
    p_gross_profit_usd, p_verified_costs_usd, v_owner_amount,
    v_member_amount, btrim(p_evidence_url), v_actor
  )
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)
  from public, anon;
grant execute on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)
  to authenticated;

-- Member withdrawal: p_source_profit_usd is the amount of member-owned share requested.
-- It is validated and reserved against member_profit_usd from settlements, not net_profit_usd.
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
  v_remaining numeric(24,8);
  v_reserved numeric(24,8);
  v_available numeric(24,8);
  v_take numeric(24,8);
  v_payout_amount numeric(20,6);
  v_scale integer;
  v_destination text := btrim(coalesce(p_payout_destination,''));
begin
  if v_member is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_request_reference is null
    or p_source_profit_usd is null or p_source_profit_usd <= 0
    or p_source_profit_usd::text in ('NaN','Infinity','-Infinity')
    or p_source_profit_usd <> round(p_source_profit_usd,8) then
    raise exception 'A stable reference and positive member-share amount are required'
      using errcode = '22023';
  end if;
  if p_payout_currency is null or p_payout_method is null
    or p_payout_currency not in ('RWF','USDT')
    or (p_payout_currency = 'RWF' and p_payout_method <> 'momo')
    or (p_payout_currency = 'USDT' and p_payout_method <> 'usdt_trc20')
    or length(v_destination) not between 6 and 200 then
    raise exception 'Choose a valid MTN MoMo/RWF or USDT TRC20 destination'
      using errcode = '22023';
  end if;
  if p_payout_method = 'usdt_trc20'
    and v_destination !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' then
    raise exception 'Enter a valid USDT TRC20 address' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_reference::text,0)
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
    return jsonb_build_object('ok',true,'withdrawal_request_id',v_existing.id,
      'status',v_existing.status,'idempotent_replay',true);
  end if;

  -- Keep withdrawal attribution aligned with the settlement-time eligibility
  -- rule. Commissions are already allocated at verified settlement and are not
  -- recalculated or charged again when the member requests a withdrawal.
  select a.referrer_user_id into v_referrer
  from public.crypto_referral_attributions a
  join auth.users u on u.id = a.referrer_user_id
  join public.crypto_referral_codes c
    on c.user_id = a.referrer_user_id
   and c.referral_code = a.referral_code
  where a.referred_user_id = v_member
    and a.referrer_user_id <> v_member
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
  order by a.created_at
  limit 1;

  select s.owner_user_id into v_owner
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true for share;

  if v_owner is null or v_owner = v_member then
    raise exception 'The platform owner beneficiary is not configured'
      using errcode = '55000';
  end if;

  select * into v_quote
  from public.wallet_conversion_quotes q
  where q.id = p_conversion_quote_id and q.source_currency = 'USD'
    and q.target_currency = p_payout_currency and q.active = true
    and q.valid_until > now()
  for share;
  if not found then
    raise exception 'A current valid USD conversion quote is required'
      using errcode = '55000';
  end if;

  v_scale := case when p_payout_currency = 'RWF' then 0 else 6 end;
  v_payout_amount := round(p_source_profit_usd * v_quote.rate,v_scale);
  if v_payout_amount <= 0 then
    raise exception 'Converted member payout must be positive' using errcode = '22023';
  end if;

  insert into public.crypto_mining_profit_withdrawal_requests (
    request_reference,member_user_id,referrer_user_id,owner_user_id,
    source_profit_usd,referral_commission_usd,platform_commission_usd,
    member_profit_usd,payout_currency,payout_method,payout_destination,
    payout_amount,conversion_quote_id,conversion_rate,
    conversion_source_label,conversion_source_url,conversion_valid_until
  ) values (
    p_request_reference,v_member,v_referrer,v_owner,
    p_source_profit_usd,0,0,p_source_profit_usd,
    p_payout_currency,p_payout_method,v_destination,v_payout_amount,
    v_quote.id,v_quote.rate,v_quote.source_label,v_quote.source_url,v_quote.valid_until
  ) returning id into v_request_id;

  v_remaining := p_source_profit_usd;

  for v_settlement in
    select s.id,s.member_profit_usd
    from public.crypto_mining_profit_settlements s
    where s.member_user_id = v_member and s.member_profit_usd > 0
    order by s.verified_at,s.id
    for update
  loop
    select coalesce(sum(a.allocated_usd),0) into v_reserved
    from public.crypto_mining_profit_withdrawal_allocations a
    join public.crypto_mining_profit_withdrawal_requests r
      on r.id = a.withdrawal_request_id
    where a.profit_settlement_id = v_settlement.id
      and r.status in ('pending','approved','paid');

    v_available := greatest(v_settlement.member_profit_usd - v_reserved,0);
    if v_available > 0 then
      v_take := least(v_remaining,v_available);
      insert into public.crypto_mining_profit_withdrawal_allocations(
        withdrawal_request_id,profit_settlement_id,allocated_usd
      ) values (v_request_id,v_settlement.id,v_take);
      v_remaining := v_remaining - v_take;
    end if;
    exit when v_remaining <= 0;
  end loop;

  if v_remaining > 0 then
    raise exception 'Insufficient verified, unallocated member mining profit'
      using errcode = '22023';
  end if;

  insert into public.crypto_audit_events(
    actor_user_id,action,target_type,target_id,metadata
  ) values (
    v_member,'mining_profit_withdrawal_requested',
    'crypto_mining_profit_withdrawal_requests',v_request_id::text,
    jsonb_build_object(
      'request_reference',p_request_reference,
      'member_share_reserved_usd',p_source_profit_usd,
      'referrer_user_id',v_referrer,
      'commissions_already_allocated_at_settlement',true,
      'payout_currency',p_payout_currency,'payout_amount',v_payout_amount
    )
  );

  return jsonb_build_object(
    'ok',true,'withdrawal_request_id',v_request_id,'status','pending',
    'member_share_reserved_usd',p_source_profit_usd,
    'referral_commission_usd',0,'platform_commission_usd',0,
    'member_profit_usd',p_source_profit_usd,
    'payout_currency',p_payout_currency,'payout_amount',v_payout_amount,
    'conversion_quote_id',v_quote.id
  );
end;
$function$;

revoke all on function public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)
  from public,anon;
grant execute on function public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)
  to authenticated;

-- Review controls only the payout lifecycle. Settlement commissions are independent
-- and must never be approved/reversed as a side effect of a member's withdrawal.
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
  v_reference text := btrim(coalesce(p_provider_payout_reference,''));
  v_evidence text := btrim(coalesce(p_payout_evidence_url,''));
begin
  if v_actor is null or not public.has_role(v_actor,'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_withdrawal_request_id is null or p_decision is null
    or p_decision not in ('approve','reject','paid') then
    raise exception 'A valid withdrawal request and decision are required' using errcode = '22023';
  end if;

  select * into v_request
  from public.crypto_mining_profit_withdrawal_requests
  where id = p_withdrawal_request_id for update;
  if not found then
    raise exception 'Mining withdrawal request not found' using errcode = 'P0002';
  end if;

  if p_decision = 'approve' then
    if v_request.status = 'approved' then
      return jsonb_build_object('ok',true,'status','approved','idempotent_replay',true);
    end if;
    if v_request.status <> 'pending' then
      raise exception 'Only pending mining withdrawals can be approved' using errcode = '55000';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
      set status='approved',reviewed_by=v_actor,reviewed_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
      where id=v_request.id;
  elsif p_decision = 'reject' then
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok',true,'status','rejected','idempotent_replay',true);
    end if;
    if v_request.status not in ('pending','approved') then
      raise exception 'Only pending or approved mining withdrawals can be rejected' using errcode = '55000';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
      set status='rejected',reviewed_by=v_actor,reviewed_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
      where id=v_request.id;
  else
    if v_request.status='paid'
      and v_request.provider_payout_reference=v_reference
      and v_request.payout_evidence_url=v_evidence then
      return jsonb_build_object('ok',true,'status','paid','idempotent_replay',true);
    end if;
    if v_request.status <> 'approved'
      or length(v_reference) not between 3 and 180
      or v_evidence !~ '^https://'
      or length(v_evidence) not between 10 and 2000 then
      raise exception 'Approved request, payout reference and HTTPS evidence are required'
        using errcode = '22023';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
      set status='paid',provider_payout_reference=v_reference,
        payout_evidence_url=v_evidence,paid_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
      where id=v_request.id;
  end if;

  insert into public.crypto_audit_events(
    actor_user_id,action,target_type,target_id,metadata
  ) values (
    v_actor,'mining_profit_withdrawal_' ||
      case when p_decision='paid' then 'paid' else p_decision || 'd' end,
    'crypto_mining_profit_withdrawal_requests',v_request.id::text,
    jsonb_build_object(
      'request_reference',v_request.request_reference,
      'member_user_id',v_request.member_user_id,
      'decision',p_decision,
      'payout_currency',v_request.payout_currency,
      'payout_amount',v_request.payout_amount,
      'provider_payout_reference',case when p_decision='paid' then v_reference else null end
    )
  );

  return jsonb_build_object(
    'ok',true,'withdrawal_request_id',v_request.id,
    'status',case when p_decision='paid' then 'paid' else p_decision || 'd' end
  );
end;
$function$;

revoke all on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)
  from public,anon;
grant execute on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)
  to authenticated;

comment on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text) is
  'Admin-only settlement of independently verified realized net mining profit. Allocates 15/5/80 with a valid referrer, otherwise 20/80, exactly once at settlement.';
comment on function public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid) is
  'Member-only withdrawal of already allocated member mining share. Reserves member_profit_usd only; never recalculates owner/referral commissions.';


-- Provider payout authentication is not yet integrated. Approval and rejection
-- remain available, but an admin cannot mark a member withdrawal paid manually.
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
begin
  if v_actor is null or not public.has_role(v_actor,'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_withdrawal_request_id is null or p_decision is null
    or p_decision not in ('approve','reject','paid') then
    raise exception 'A valid withdrawal request and decision are required' using errcode = '22023';
  end if;
  if p_decision = 'paid' then
    raise exception 'Manual payout confirmation is disabled pending authenticated provider or chain evidence'
      using errcode = '55000';
  end if;

  select * into v_request
  from public.crypto_mining_profit_withdrawal_requests
  where id = p_withdrawal_request_id for update;
  if not found then
    raise exception 'Mining withdrawal request not found' using errcode = 'P0002';
  end if;
  if v_request.member_user_id = v_actor then
    raise exception 'Admins cannot review their own mining withdrawal requests' using errcode = '42501';
  end if;

  if p_decision = 'approve' then
    if v_request.status = 'approved' then
      return jsonb_build_object('ok',true,'status','approved','idempotent_replay',true);
    end if;
    if v_request.status <> 'pending' then
      raise exception 'Only pending mining withdrawals can be approved' using errcode = '55000';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
      set status='approved',reviewed_by=v_actor,reviewed_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
      where id=v_request.id;
  else
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok',true,'status','rejected','idempotent_replay',true);
    end if;
    if v_request.status not in ('pending','approved') then
      raise exception 'Only pending or approved mining withdrawals can be rejected' using errcode = '55000';
    end if;
    update public.crypto_mining_profit_withdrawal_requests
      set status='rejected',reviewed_by=v_actor,reviewed_at=now(),
        admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
      where id=v_request.id;
  end if;

  insert into public.crypto_audit_events(
    actor_user_id,action,target_type,target_id,metadata
  ) values (
    v_actor,'mining_profit_withdrawal_' || p_decision || 'd',
    'crypto_mining_profit_withdrawal_requests',v_request.id::text,
    jsonb_build_object(
      'request_reference',v_request.request_reference,
      'member_user_id',v_request.member_user_id,
      'decision',p_decision,
      'payout_currency',v_request.payout_currency,
      'payout_amount',v_request.payout_amount,
      'settlement_commissions_unchanged',true
    )
  );

  return jsonb_build_object(
    'ok',true,'withdrawal_request_id',v_request.id,'status',p_decision || 'd'
  );
end;
$function$;

revoke all on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)
  from public,anon;
grant execute on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)
  to authenticated;


commit;


-- Re-apply the fail-closed provider gate after installing settlement-time allocation.
-- This preserves the allocation trigger and member withdrawal flow, but does not
-- allow admin-entered amounts/evidence to create a cash settlement.
begin;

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
begin
  if v_actor is null
    or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Administrator access required'
      using errcode = '42501';
  end if;

  raise exception
    'Provider-authenticated mining settlement is not configured; manual profit values, references, and evidence URLs cannot credit member or commission ledgers'
    using errcode = '55000';
end;
$function$;

revoke all on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)
  from public, anon;
grant execute on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)
  to authenticated;

comment on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text) is
  'Fail-closed: does not credit member wallets or owner commissions. Manual admin-entered profit/cost/reference/evidence cannot create cash mining settlements. Enable only after provider-authenticated payout event verification and replay protection are implemented.';

commit;
