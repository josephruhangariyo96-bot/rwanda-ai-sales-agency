-- Unified, evidence-backed revenue events for the six modules that do not yet
-- have a dedicated commission capture pipeline. This is an admin-reviewed
-- manual reconciliation path, not an automatic claim of payment.
--
-- AI Market and Crypto Harvest Hub keep their existing dedicated triggers.

create table if not exists public.module_verified_revenue_events (
  id uuid primary key default gen_random_uuid(),
  module_key text not null check (
    module_key in (
      'business_hub',
      'ai_world_studio',
      'jobs_careers',
      'automation_studio',
      'agency_services',
      'subscriptions'
    )
  ),
  member_user_id uuid not null references auth.users(id) on delete restrict,
  gross_amount numeric(30, 12) not null check (gross_amount > 0),
  eligible_net_amount numeric(30, 12) not null
    check (eligible_net_amount > 0 and eligible_net_amount <= gross_amount),
  currency text not null check (currency ~ '^[A-Z0-9]{2,12}$'),
  payment_method text not null check (
    payment_method in ('mtn_momo', 'usdt_trc20', 'bank_transfer', 'other')
  ),
  payment_reference text not null check (length(btrim(payment_reference)) between 6 and 160),
  fulfillment_reference text not null check (length(btrim(fulfillment_reference)) between 6 and 2000),
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  verified_by uuid not null references auth.users(id) on delete restrict,
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (payment_method, payment_reference)
);

comment on table public.module_verified_revenue_events is
  'Admin-verified and fulfilled revenue for Business Hub, AI World Studio, Jobs & Careers, Automation Studio, Agency Services and Subscriptions. Not a wallet or payout ledger.';

create index if not exists module_verified_revenue_member_created_idx
  on public.module_verified_revenue_events (member_user_id, created_at desc);
create index if not exists module_verified_revenue_module_created_idx
  on public.module_verified_revenue_events (module_key, created_at desc);

alter table public.module_verified_revenue_events enable row level security;

drop policy if exists module_verified_revenue_owner_admin_select
  on public.module_verified_revenue_events;
create policy module_verified_revenue_owner_admin_select
  on public.module_verified_revenue_events
  for select to authenticated
  using (
    verified_by = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin')
  );

revoke all on public.module_verified_revenue_events from anon, authenticated;
grant select on public.module_verified_revenue_events to authenticated;
grant all on public.module_verified_revenue_events to service_role;

create or replace function public.capture_module_verified_owner_commission()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
begin
  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true and active = true;

  if v_owner_user_id is null or v_rate_bps is null or v_rate_bps <> 2000 then
    raise exception 'Active 20 percent owner commission settings are required';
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
    new.module_key,
    'module_verified_revenue_events',
    new.id,
    new.member_user_id,
    new.gross_amount,
    new.eligible_net_amount,
    v_rate_bps,
    round(new.eligible_net_amount * v_rate_bps / 10000, 12),
    new.currency,
    new.evidence || jsonb_build_object(
      'payment_method', new.payment_method,
      'payment_reference', new.payment_reference,
      'fulfillment_reference', new.fulfillment_reference,
      'verified_by', new.verified_by,
      'verified_at', new.verified_at
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$$;

revoke all on function public.capture_module_verified_owner_commission()
  from public, anon, authenticated;

drop trigger if exists module_verified_revenue_owner_commission
  on public.module_verified_revenue_events;
create trigger module_verified_revenue_owner_commission
  after insert on public.module_verified_revenue_events
  for each row
  execute function public.capture_module_verified_owner_commission();

create or replace function public.admin_record_module_verified_revenue(
  p_module_key text,
  p_member_user_id uuid,
  p_gross_amount numeric,
  p_eligible_net_amount numeric,
  p_currency text,
  p_payment_method text,
  p_payment_reference text,
  p_fulfillment_reference text,
  p_evidence jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'Admin access required';
  end if;

  if p_module_key not in (
    'business_hub',
    'ai_world_studio',
    'jobs_careers',
    'automation_studio',
    'agency_services',
    'subscriptions'
  ) then
    raise exception 'Unsupported module for this revenue pipeline';
  end if;

  if p_member_user_id is null
    or p_gross_amount is null
    or p_eligible_net_amount is null
    or p_gross_amount <= 0
    or p_eligible_net_amount <= 0
    or p_eligible_net_amount > p_gross_amount
    or p_currency !~ '^[A-Z0-9]{2,12}$'
    or p_payment_method not in ('mtn_momo', 'usdt_trc20', 'bank_transfer', 'other')
    or nullif(btrim(p_payment_reference), '') is null
    or nullif(btrim(p_fulfillment_reference), '') is null
    or jsonb_typeof(coalesce(p_evidence, '{}'::jsonb)) <> 'object'
    or nullif(btrim(coalesce(p_evidence, '{}'::jsonb)->>'evidence_note'), '') is null
  then
    raise exception 'Valid payment and fulfillment evidence is required';
  end if;

  if not exists (select 1 from auth.users where id = p_member_user_id) then
    raise exception 'Member account not found';
  end if;

  if not exists (
    select 1
    from public.member_module_access
    where user_id = p_member_user_id
      and module_key = p_module_key
      and active = true
  ) then
    raise exception 'Member does not have active access to this module';
  end if;

  insert into public.module_verified_revenue_events (
    module_key,
    member_user_id,
    gross_amount,
    eligible_net_amount,
    currency,
    payment_method,
    payment_reference,
    fulfillment_reference,
    evidence,
    verified_by
  )
  values (
    p_module_key,
    p_member_user_id,
    p_gross_amount,
    p_eligible_net_amount,
    p_currency,
    p_payment_method,
    btrim(p_payment_reference),
    btrim(p_fulfillment_reference),
    coalesce(p_evidence, '{}'::jsonb),
    auth.uid()
  )
  on conflict (payment_method, payment_reference) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
    from public.module_verified_revenue_events
    where payment_method = p_payment_method
      and payment_reference = btrim(p_payment_reference)
      and module_key = p_module_key
      and fulfillment_reference = btrim(p_fulfillment_reference)
      and member_user_id = p_member_user_id
      and gross_amount = p_gross_amount
      and eligible_net_amount = p_eligible_net_amount
      and currency = p_currency
      and payment_method = p_payment_method;

    if v_id is null then
      raise exception 'Duplicate payment and fulfillment references conflict with an existing revenue event';
    end if;
  end if;

  return v_id;
end;
$$;

revoke all on function public.admin_record_module_verified_revenue(
  text, uuid, numeric, numeric, text, text, text, text, jsonb
) from public, anon;
grant execute on function public.admin_record_module_verified_revenue(
  text, uuid, numeric, numeric, text, text, text, text, jsonb
) to authenticated;
