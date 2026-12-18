-- Mining contract purchase payments are principal/capital, not agency revenue.
-- The 20% owner share is earned only from verified net mining profit.
drop trigger if exists crypto_mining_platform_revenue_owner_commission
  on public.crypto_mining_platform_revenue;

create or replace function public.audit_crypto_mining_payment_review()
returns trigger
language plpgsql
set search_path to ''
as $function$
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
  end if;

  return new;
end;
$function$;

comment on function public.audit_crypto_mining_payment_review() is
  'Admin-only audit for mining contract payment proof. Verified contract purchase payments represent member principal and never generate owner commission.';

comment on column public.crypto_mining_contracts.platform_fee_bps is
  'Legacy column retained for compatibility; 2000 means 20% of verified net mining profit only, never a fee on contract purchase principal.';
comment on column public.crypto_mining_purchase_requests.platform_fee_bps_snapshot is
  'Legacy snapshot retained for compatibility; 2000 means 20% of verified net mining profit only, never a fee on contract purchase principal.';

create table if not exists public.crypto_mining_profit_settlements (
  id uuid primary key default gen_random_uuid(),
  purchase_request_id uuid not null references public.crypto_mining_purchase_requests(id) on delete restrict,
  member_user_id uuid not null references auth.users(id) on delete restrict,
  provider_payout_reference text not null,
  gross_profit_usd numeric(24, 8) not null check (gross_profit_usd > 0),
  verified_costs_usd numeric(24, 8) not null default 0 check (verified_costs_usd >= 0),
  net_profit_usd numeric(24, 8) generated always as (gross_profit_usd - verified_costs_usd) stored,
  owner_commission_usd numeric(24, 8) generated always as (round((gross_profit_usd - verified_costs_usd) * 0.20, 8)) stored,
  member_profit_usd numeric(24, 8) generated always as (round((gross_profit_usd - verified_costs_usd) * 0.80, 8)) stored,
  currency text not null default 'USD' check (currency = 'USD'),
  evidence_url text not null check (evidence_url ~ '^https://'),
  verified_by uuid not null references auth.users(id) on delete restrict,
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint crypto_mining_profit_settlements_positive_net_check
    check (gross_profit_usd > verified_costs_usd),
  constraint crypto_mining_profit_settlements_reference_check
    check (length(btrim(provider_payout_reference)) between 3 and 180),
  constraint crypto_mining_profit_settlements_evidence_check
    check (length(btrim(evidence_url)) between 10 and 2000),
  constraint crypto_mining_profit_settlements_provider_reference_key
    unique (provider_payout_reference)
);

create index if not exists crypto_mining_profit_settlements_member_created_idx
  on public.crypto_mining_profit_settlements (member_user_id, created_at desc);
create index if not exists crypto_mining_profit_settlements_request_idx
  on public.crypto_mining_profit_settlements (purchase_request_id, created_at desc);

alter table public.crypto_mining_profit_settlements enable row level security;

drop policy if exists "Members can read own mining profit settlements"
  on public.crypto_mining_profit_settlements;
create policy "Members can read own mining profit settlements"
  on public.crypto_mining_profit_settlements
  for select to authenticated
  using (member_user_id = (select auth.uid()));

drop policy if exists "Admins can read all mining profit settlements"
  on public.crypto_mining_profit_settlements;
create policy "Admins can read all mining profit settlements"
  on public.crypto_mining_profit_settlements
  for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

revoke all on public.crypto_mining_profit_settlements from anon, authenticated;
grant select on public.crypto_mining_profit_settlements to authenticated;

-- Permit the immutable wallet ledger to record verified member mining profit.
alter table public.wallet_ledger
  drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type = any (array[
    'deposit', 'withdrawal_reserve', 'withdrawal_refund',
    'transfer_in', 'transfer_out', 'platform_commission',
    'admin_adjustment', 'mining_profit'
  ]));

create or replace function public.capture_crypto_mining_profit_owner_commission()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
begin
  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true and active = true;

  if v_owner_user_id is null or v_rate_bps is distinct from 2000 then
    raise exception 'Active 20 percent owner commission settings are required';
  end if;

  if new.owner_commission_usd <= 0 then
    raise exception 'Verified mining profit is too small to record an owner commission';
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
    'crypto_mining_profit_settlements',
    new.id,
    new.member_user_id,
    new.gross_profit_usd,
    new.net_profit_usd,
    v_rate_bps,
    new.owner_commission_usd,
    new.currency,
    jsonb_build_object(
      'purchase_request_id', new.purchase_request_id,
      'provider_payout_reference', new.provider_payout_reference,
      'verified_costs_usd', new.verified_costs_usd,
      'member_profit_usd', new.member_profit_usd,
      'evidence_url', new.evidence_url,
      'verified_by', new.verified_by,
      'verified_at', new.verified_at,
      'commission_basis', 'verified_net_mining_profit_only'
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  -- Credit the member's 80% share to the existing USD wallet ledger.
  -- The wallet ledger is immutable and withdrawal requests reserve funds from it.
  insert into public.wallet_accounts (user_id, currency)
  values (new.member_user_id, 'USD')
  on conflict (user_id, currency) do nothing;

  insert into public.wallet_ledger (
    account_id,
    user_id,
    currency,
    entry_type,
    amount,
    reference,
    description,
    created_by
  )
  select
    a.id,
    new.member_user_id,
    'USD',
    'mining_profit',
    new.member_profit_usd,
    'mining-profit:' || new.id::text,
    '80% member share of verified net mining profit; principal excluded',
    new.verified_by
  from public.wallet_accounts a
  where a.user_id = new.member_user_id
    and a.currency = 'USD'
  on conflict (entry_type, reference) do nothing;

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
  v_member_user_id uuid;
  v_request_status text;
  v_contract_reference text;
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

  insert into public.crypto_mining_profit_settlements (
    purchase_request_id,
    member_user_id,
    provider_payout_reference,
    gross_profit_usd,
    verified_costs_usd,
    evidence_url,
    verified_by
  )
  values (
    p_purchase_request_id,
    v_member_user_id,
    btrim(p_provider_payout_reference),
    p_gross_profit_usd,
    p_verified_costs_usd,
    btrim(p_evidence_url),
    v_actor
  )
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.admin_record_crypto_mining_profit_settlement(uuid, text, numeric, numeric, text)
  from public, anon;
grant execute on function public.admin_record_crypto_mining_profit_settlement(uuid, text, numeric, numeric, text)
  to authenticated;

comment on function public.admin_record_crypto_mining_profit_settlement(uuid, text, numeric, numeric, text) is
  'Admin-only recording of provider-evidenced realized mining profit. The 20% owner commission is calculated on net profit only; member principal is excluded.';
