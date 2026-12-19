-- Module-specific owner commission rates.
-- The global 20% setting remains reserved for dedicated mining-profit rules.
-- AI Market has its own marketplace seller fee/owner-revenue pipeline.
-- These six general modules default to 0% until an admin explicitly configures a rate.

create table if not exists public.module_owner_commission_rules (
  module_key text primary key check (
    module_key in (
      'business_hub',
      'ai_world_studio',
      'jobs_careers',
      'automation_studio',
      'agency_services',
      'subscriptions'
    )
  ),
  commission_rate_bps integer not null default 0
    check (commission_rate_bps between 0 and 5000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

comment on table public.module_owner_commission_rules is
  'Explicit per-module owner commission policy. Defaults to 0 bps; never inherits the global 20% mining setting. AI Market and Crypto Harvest Hub use separate commission pipelines.';

insert into public.module_owner_commission_rules (module_key, commission_rate_bps)
values
  ('business_hub', 0),
  ('ai_world_studio', 0),
  ('jobs_careers', 0),
  ('automation_studio', 0),
  ('agency_services', 0),
  ('subscriptions', 0)
on conflict (module_key) do nothing;

alter table public.module_owner_commission_rules enable row level security;

drop policy if exists module_owner_commission_rules_admin_select
  on public.module_owner_commission_rules;
create policy module_owner_commission_rules_admin_select
  on public.module_owner_commission_rules
  for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

revoke all on public.module_owner_commission_rules from anon, authenticated;
grant select on public.module_owner_commission_rules to authenticated;
grant all on public.module_owner_commission_rules to service_role;

create or replace function public.admin_set_module_owner_commission_rule(
  p_module_key text,
  p_commission_rate_bps integer
)
returns public.module_owner_commission_rules
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row public.module_owner_commission_rules;
begin
  if auth.uid() is null
    or not public.has_role((select auth.uid()), 'admin') then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_module_key is null
    or p_module_key not in (
      'business_hub',
      'ai_world_studio',
      'jobs_careers',
      'automation_studio',
      'agency_services',
      'subscriptions'
    )
    or p_commission_rate_bps is null
    or p_commission_rate_bps not between 0 and 5000 then
    raise exception 'A supported module and commission rate from 0 to 5000 bps are required'
      using errcode = '22023';
  end if;

  insert into public.module_owner_commission_rules (
    module_key, commission_rate_bps, updated_by, updated_at
  )
  values (p_module_key, p_commission_rate_bps, auth.uid(), now())
  on conflict (module_key) do update
    set commission_rate_bps = excluded.commission_rate_bps,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
  returning * into v_row;

  return v_row;
end;
$function$;

revoke all on function public.admin_set_module_owner_commission_rule(text, integer)
  from public, anon;
grant execute on function public.admin_set_module_owner_commission_rule(text, integer)
  to authenticated;

create or replace function public.capture_module_verified_owner_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
  v_scale integer;
  v_commission_amount numeric;
  v_member_amount numeric;
  v_wallet_account_id uuid;
begin
  if new.currency not in ('USD', 'RWF', 'USDT') then
    raise exception 'Verified module revenue must use USD, RWF, or USDT';
  end if;

  v_scale := case new.currency
    when 'RWF' then 0
    when 'USDT' then 6
    else 8
  end;

  if new.gross_amount <> round(new.gross_amount, v_scale)
    or new.eligible_net_amount <> round(new.eligible_net_amount, v_scale) then
    raise exception 'Revenue amount exceeds the supported precision for %', new.currency;
  end if;

  select r.commission_rate_bps
    into v_rate_bps
  from public.module_owner_commission_rules r
  where r.module_key = new.module_key;

  if v_rate_bps is null then
    raise exception 'No explicit owner commission rule exists for module %', new.module_key;
  end if;

  v_commission_amount := round(new.eligible_net_amount * v_rate_bps / 10000.0, v_scale);
  v_member_amount := round(new.eligible_net_amount, v_scale) - v_commission_amount;

  if v_member_amount <= 0 then
    raise exception 'Verified revenue must leave a positive member share';
  end if;

  if v_commission_amount > 0 then
    select s.owner_user_id
      into v_owner_user_id
    from public.owner_commission_settings s
    where s.singleton = true and s.active = true;

    if v_owner_user_id is null then
      raise exception 'Active owner beneficiary is required for a non-zero module commission';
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
      v_commission_amount,
      new.currency,
      new.evidence || jsonb_build_object(
        'payment_method', new.payment_method,
        'payment_reference', new.payment_reference,
        'fulfillment_reference', new.fulfillment_reference,
        'verified_by', new.verified_by,
        'verified_at', new.verified_at,
        'commission_basis', 'explicit_module_rule'
      )
    )
    on conflict (owner_user_id, source_table, source_id) do nothing;
  end if;

  insert into public.wallet_accounts (user_id, currency)
  values (new.member_user_id, new.currency)
  on conflict (user_id, currency) do nothing;

  select a.id
    into v_wallet_account_id
  from public.wallet_accounts a
  where a.user_id = new.member_user_id
    and a.currency = new.currency
  for update;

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
  values (
    v_wallet_account_id,
    new.member_user_id,
    new.currency,
    'module_earning',
    v_member_amount,
    'module-revenue:' || new.id::text,
    'Verified ' || replace(new.module_key, '_', ' ')
      || ' revenue after ' || (v_rate_bps / 100.0)::text || '% owner commission',
    new.verified_by
  )
  on conflict (entry_type, reference) do nothing;

  return new;
end;
$function$;

revoke all on function public.capture_module_verified_owner_commission()
  from public, anon, authenticated;

comment on function public.capture_module_verified_owner_commission() is
  'Credits member net verified revenue and records an owner commission only at the explicit per-module rate. It never inherits the global 20% mining commission setting.';


-- Membership sales use the subscriptions module rule too; do not silently
-- inherit the global 20% rate from owner_commission_settings.
create or replace function public.capture_verified_membership_owner_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
  v_rate_bps integer;
  v_member_user_id uuid;
begin
  if new.status <> 'verified' or old.status = 'verified' then
    return new;
  end if;

  if new.amount_usd is null or new.amount_usd <= 0 then
    raise exception 'Verified membership payments must have a positive amount';
  end if;

  select r.commission_rate_bps
    into v_rate_bps
  from public.module_owner_commission_rules r
  where r.module_key = 'subscriptions';

  if v_rate_bps is null then
    raise exception 'An explicit subscriptions commission rule is required';
  end if;

  if v_rate_bps = 0 then
    return new;
  end if;

  select s.owner_user_id
    into v_owner_user_id
  from public.owner_commission_settings s
  where s.singleton = true and s.active = true;

  if v_owner_user_id is null then
    raise exception 'Active owner beneficiary is required for membership commission';
  end if;

  select coalesce(
    new.user_id,
    (
      select u.id
      from auth.users u
      where lower(u.email) = lower(new.email)
      order by u.created_at
      limit 1
    )
  )
  into v_member_user_id;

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
    'subscriptions',
    'payment_requests',
    new.id,
    v_member_user_id,
    new.amount_usd,
    new.amount_usd,
    v_rate_bps,
    round(new.amount_usd * v_rate_bps / 10000.0, 2),
    'USD',
    jsonb_build_object(
      'plan', new.plan,
      'payment_method', new.method,
      'payment_reference', new.reference,
      'verified_by', new.verified_by,
      'verified_at', new.verified_at,
      'commission_basis', 'explicit_subscriptions_module_rule'
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.capture_verified_membership_owner_commission()
  from public, anon, authenticated;

-- Record the subscription commission exactly when a membership payment first
-- transitions to verified. Repeated updates cannot create a second commission.
drop trigger if exists payment_requests_verified_membership_owner_commission
  on public.payment_requests;
create trigger payment_requests_verified_membership_owner_commission
after update of status on public.payment_requests
for each row
when (new.status = 'verified' and old.status is distinct from new.status)
execute function public.capture_verified_membership_owner_commission();

