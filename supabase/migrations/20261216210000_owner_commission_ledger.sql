-- Owner commission ledger: 20% of verified net agency revenue.
-- Provider/seller pass-through, deposits, transfers, refunds and unverified mining telemetry are excluded.

create table if not exists public.owner_commission_settings (
  singleton boolean primary key default true check (singleton),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  commission_rate_bps integer not null default 2000
    check (commission_rate_bps > 0 and commission_rate_bps <= 10000),
  commission_basis text not null default 'net_agency_revenue'
    check (commission_basis = 'net_agency_revenue'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.owner_commission_settings is
  'Single owner beneficiary and rate for the append-only owner commission ledger. Default 2000 bps (20%) of verified net agency revenue.';

-- Seed only when exactly one admin exists; fail closed if ownership is ambiguous.
insert into public.owner_commission_settings (singleton, owner_user_id, commission_rate_bps)
select true, (array_agg(admins.user_id))[1], 2000
from (
  select distinct user_id
  from public.user_roles
  where role = 'admin'
) as admins
having count(*) = 1
on conflict (singleton) do nothing;

create table if not exists public.owner_commission_ledger (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  module_key text not null check (
    module_key in (
      'ai_market',
      'business_hub',
      'ai_world_studio',
      'jobs_careers',
      'automation_studio',
      'crypto_harvest_hub',
      'agency_services',
      'subscriptions'
    )
  ),
  source_table text not null,
  source_id uuid not null,
  member_user_id uuid references auth.users(id) on delete set null,
  gross_amount numeric(30, 12) not null check (gross_amount >= 0),
  eligible_net_amount numeric(30, 12) not null
    check (eligible_net_amount > 0 and eligible_net_amount <= gross_amount),
  commission_rate_bps integer not null
    check (commission_rate_bps > 0 and commission_rate_bps <= 10000),
  commission_amount numeric(30, 12) not null check (commission_amount > 0),
  currency text not null check (currency ~ '^[A-Z0-9]{2,12}$'),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'paid', 'reversed')),
  evidence jsonb not null default '{}'::jsonb,
  payout_reference text,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  paid_at timestamptz,
  reversed_at timestamptz,
  unique (owner_user_id, source_table, source_id),
  check (status <> 'paid' or (payout_reference is not null and length(btrim(payout_reference)) > 0))
);

comment on table public.owner_commission_ledger is
  'Idempotent owner commission accruals based only on verified net agency revenue. This ledger does not itself move or credit wallet funds.';

create index if not exists owner_commission_ledger_owner_created_idx
  on public.owner_commission_ledger (owner_user_id, created_at desc);
create index if not exists owner_commission_ledger_module_status_idx
  on public.owner_commission_ledger (module_key, status, created_at desc);
create index if not exists owner_commission_ledger_member_idx
  on public.owner_commission_ledger (member_user_id)
  where member_user_id is not null;

alter table public.owner_commission_settings enable row level security;
alter table public.owner_commission_ledger enable row level security;

drop policy if exists owner_commission_settings_admin_select on public.owner_commission_settings;
create policy owner_commission_settings_admin_select
  on public.owner_commission_settings
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists owner_commission_settings_admin_update on public.owner_commission_settings;
create policy owner_commission_settings_admin_update
  on public.owner_commission_settings
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists owner_commission_ledger_owner_admin_select on public.owner_commission_ledger;
create policy owner_commission_ledger_owner_admin_select
  on public.owner_commission_ledger
  for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    or public.has_role(auth.uid(), 'admin')
  );

revoke all on public.owner_commission_settings from anon, authenticated;
grant select, update on public.owner_commission_settings to authenticated;
grant all on public.owner_commission_settings to service_role;
revoke all on public.owner_commission_ledger from anon, authenticated;
grant select on public.owner_commission_ledger to authenticated;
grant all on public.owner_commission_ledger to service_role;

create or replace function public.record_owner_commission_event(
  p_module_key text,
  p_source_table text,
  p_source_id uuid,
  p_member_user_id uuid,
  p_gross_amount numeric,
  p_eligible_net_amount numeric,
  p_currency text,
  p_evidence jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
  v_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role required to record verified commission events';
  end if;

  if p_module_key not in (
    'ai_market',
    'business_hub',
    'ai_world_studio',
    'jobs_careers',
    'automation_studio',
    'crypto_harvest_hub',
    'agency_services',
    'subscriptions'
  ) then
    raise exception 'Unsupported commission module';
  end if;

  if p_source_table not in (
    'business_hub_orders',
    'ai_world_studio_orders',
    'jobs_careers_paid_services',
    'automation_studio_orders',
    'crypto_mining_contract_payments',
    'agency_service_orders',
    'subscription_payments'
  ) then
    raise exception 'Unsupported commission source';
  end if;

  if p_source_id is null
    or p_gross_amount is null
    or p_eligible_net_amount is null
    or p_gross_amount < 0
    or p_eligible_net_amount <= 0
    or p_eligible_net_amount > p_gross_amount
    or p_currency !~ '^[A-Z0-9]{2,12}$'
  then
    raise exception 'Invalid verified revenue event';
  end if;

  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true and active = true;

  if v_owner_user_id is null then
    raise exception 'Owner commission settings are not configured';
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
    p_module_key,
    p_source_table,
    p_source_id,
    p_member_user_id,
    p_gross_amount,
    p_eligible_net_amount,
    v_rate_bps,
    round(p_eligible_net_amount * v_rate_bps / 10000, 12),
    p_currency,
    coalesce(p_evidence, '{}'::jsonb)
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  select id into v_id
  from public.owner_commission_ledger
  where owner_user_id = v_owner_user_id
    and source_table = p_source_table
    and source_id = p_source_id;

  return v_id;
end;
$$;

revoke all on function public.record_owner_commission_event(text, text, uuid, uuid, numeric, numeric, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.record_owner_commission_event(text, text, uuid, uuid, numeric, numeric, text, jsonb)
  to service_role;

create or replace function public.capture_marketplace_owner_commission()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
  v_member_user_id uuid;
begin
  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true and active = true;

  if v_owner_user_id is null or new.platform_revenue <= 0 then
    return new;
  end if;

  select user_id into v_member_user_id
  from public.orders
  where id = new.order_id;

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
    'ai_market',
    'marketplace_platform_revenue',
    new.id,
    v_member_user_id,
    new.gross_received,
    new.platform_revenue,
    v_rate_bps,
    round(new.platform_revenue * v_rate_bps / 10000, 12),
    new.currency,
    jsonb_build_object(
      'payment_id', new.payment_id,
      'order_id', new.order_id,
      'confirmed_at', new.confirmed_at,
      'confirmed_by', new.confirmed_by
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$$;

revoke all on function public.capture_marketplace_owner_commission() from public, anon, authenticated;

drop trigger if exists marketplace_platform_revenue_owner_commission on public.marketplace_platform_revenue;
create trigger marketplace_platform_revenue_owner_commission
  after insert on public.marketplace_platform_revenue
  for each row
  execute function public.capture_marketplace_owner_commission();

create or replace function public.admin_set_owner_commission_status(
  p_commission_id uuid,
  p_status text,
  p_payout_reference text default null,
  p_evidence jsonb default '{}'::jsonb
)
returns public.owner_commission_ledger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.owner_commission_ledger;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Admin access required';
  end if;

  if p_status not in ('approved', 'paid', 'reversed') then
    raise exception 'Unsupported commission status';
  end if;

  if p_status = 'paid' and nullif(btrim(p_payout_reference), '') is null then
    raise exception 'A payout reference is required before marking commission paid';
  end if;

  if p_status = 'reversed' and nullif(btrim(p_evidence->>'reason'), '') is null then
    raise exception 'A reversal reason is required';
  end if;

  update public.owner_commission_ledger
  set
    status = p_status,
    approved_at = case when p_status = 'approved' then now() else approved_at end,
    paid_at = case when p_status = 'paid' then now() else paid_at end,
    payout_reference = case when p_status = 'paid' then btrim(p_payout_reference) else payout_reference end,
    reversed_at = case when p_status = 'reversed' then now() else reversed_at end,
    evidence = evidence || coalesce(p_evidence, '{}'::jsonb)
  where id = p_commission_id
    and (
      (p_status = 'approved' and status = 'pending')
      or (p_status = 'paid' and status = 'approved')
      or (p_status = 'reversed' and status in ('pending', 'approved'))
    )
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Commission not found or invalid status transition';
  end if;

  return v_row;
end;
$$;

revoke all on function public.admin_set_owner_commission_status(uuid, text, text, jsonb)
  from public, anon;
grant execute on function public.admin_set_owner_commission_status(uuid, text, text, jsonb)
  to authenticated, service_role;
