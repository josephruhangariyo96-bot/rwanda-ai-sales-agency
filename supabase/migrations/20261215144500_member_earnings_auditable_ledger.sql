-- Auditable member earnings foundation.
-- Depends on trusted server-side payment + fulfillment verification. No wallet credits or payouts occur here.
create table if not exists public.member_commission_rules (
  service_key text primary key,
  commission_rate numeric(7,4) not null check (commission_rate >= 0 and commission_rate <= 100),
  currency text not null check (currency in ('USD','RWF','USDT')),
  enabled boolean not null default false,
  disclosure text not null,
  updated_at timestamptz not null default now()
);

alter table public.member_commission_rules enable row level security;
drop policy if exists member_commission_rules_read_enabled on public.member_commission_rules;
create policy member_commission_rules_read_enabled
  on public.member_commission_rules for select to authenticated
  using (enabled = true);
grant select on public.member_commission_rules to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.member_commission_rules from anon, authenticated, public;

-- Preserve the established AI Market owner allocation. Other projects stay unconfigured
-- until their existing approved allocations are explicitly confirmed.
insert into public.member_commission_rules(service_key, commission_rate, currency, enabled, disclosure)
values ('ai_market', 20.0000, 'USD', true,
  'AI Market owner/platform commission: 20% of eligible gross collected revenue, recorded once after verified payment and fulfillment.')
on conflict (service_key) do nothing;

create table if not exists public.member_earnings_ledger (
  id uuid primary key default gen_random_uuid(),
  member_user_id uuid not null references auth.users(id) on delete restrict,
  service_key text not null references public.member_commission_rules(service_key) on delete restrict,
  source_type text not null check (source_type in ('ai_market_order','service_order','fulfilled_service','verified_referral')),
  source_ref text not null,
  source_event_key text not null unique,
  event_type text not null check (event_type in ('earning','reversal')),
  currency text not null check (currency in ('USD','RWF','USDT')),
  gross_amount numeric(20,8) not null,
  platform_commission numeric(20,8) not null,
  member_amount numeric(20,8) not null,
  commission_rate numeric(7,4) not null check (commission_rate >= 0 and commission_rate <= 100),
  reverses_entry_id uuid references public.member_earnings_ledger(id) on delete restrict,
  reason text,
  created_at timestamptz not null default now(),
  constraint member_earnings_amount_sign_check check (
    (event_type = 'earning' and gross_amount > 0 and platform_commission >= 0 and member_amount >= 0
      and platform_commission + member_amount = gross_amount and reverses_entry_id is null)
    or
    (event_type = 'reversal' and gross_amount < 0 and platform_commission <= 0 and member_amount <= 0
      and platform_commission + member_amount = gross_amount and reverses_entry_id is not null)
  )
);

create index if not exists member_earnings_member_created_idx
  on public.member_earnings_ledger(member_user_id, created_at desc);
create index if not exists member_earnings_source_idx
  on public.member_earnings_ledger(source_type, source_ref);
create unique index if not exists member_earnings_one_reversal_per_entry_uidx
  on public.member_earnings_ledger(reverses_entry_id) where reverses_entry_id is not null;

alter table public.member_earnings_ledger enable row level security;
drop policy if exists member_earnings_select_own on public.member_earnings_ledger;
create policy member_earnings_select_own
  on public.member_earnings_ledger for select to authenticated
  using (member_user_id = auth.uid());
drop policy if exists member_earnings_admin_read on public.member_earnings_ledger;
create policy member_earnings_admin_read
  on public.member_earnings_ledger for select to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role::text = 'admin'
  ));
grant select on public.member_earnings_ledger to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.member_earnings_ledger from anon, authenticated, public;

create or replace function public.record_member_earning(
  p_member_user_id uuid,
  p_service_key text,
  p_source_type text,
  p_source_ref text,
  p_source_event_key text,
  p_gross_amount numeric,
  p_currency text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rule public.member_commission_rules%rowtype;
  v_rate numeric(7,4);
  v_commission numeric(20,8);
  v_member_amount numeric(20,8);
  v_id uuid;
  v_existing public.member_earnings_ledger%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Trusted server verification required';
  end if;
  if p_member_user_id is null
     or p_service_key is null or length(btrim(p_service_key)) not between 2 and 80
     or p_source_type not in ('ai_market_order','service_order','fulfilled_service','verified_referral')
     or p_source_ref is null or length(btrim(p_source_ref)) not between 1 and 160
     or p_source_event_key is null or length(btrim(p_source_event_key)) not between 8 and 180
     or p_gross_amount is null or p_gross_amount <= 0
     or p_currency not in ('USD','RWF','USDT') then
    raise exception 'Invalid earning event';
  end if;

  select * into v_rule
    from public.member_commission_rules
   where service_key = p_service_key and enabled = true
   for share;
  if not found then raise exception 'No approved commission rule for this service'; end if;
  if v_rule.currency <> p_currency then raise exception 'Earning currency does not match the approved service rule'; end if;

  v_rate := v_rule.commission_rate;
  v_commission := round(p_gross_amount * v_rate / 100, 8);
  v_member_amount := p_gross_amount - v_commission;

  insert into public.member_earnings_ledger(
    member_user_id, service_key, source_type, source_ref, source_event_key,
    event_type, currency, gross_amount, platform_commission, member_amount, commission_rate
  ) values (
    p_member_user_id, p_service_key, p_source_type, btrim(p_source_ref), btrim(p_source_event_key),
    'earning', p_currency, p_gross_amount, v_commission, v_member_amount, v_rate
  )
  on conflict (source_event_key) do nothing
  returning id into v_id;

  if v_id is not null then return v_id; end if;

  select * into v_existing from public.member_earnings_ledger
   where source_event_key = btrim(p_source_event_key);
  if v_existing.member_user_id <> p_member_user_id
     or v_existing.service_key <> p_service_key
     or v_existing.source_type <> p_source_type
     or v_existing.source_ref <> btrim(p_source_ref)
     or v_existing.event_type <> 'earning'
     or v_existing.currency <> p_currency
     or v_existing.gross_amount <> p_gross_amount
     or v_existing.commission_rate <> v_rate then
    raise exception 'Idempotency key already used for a different earning event';
  end if;
  return v_existing.id;
end;
$$;

create or replace function public.reverse_member_earning(
  p_earning_id uuid,
  p_reversal_event_key text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_original public.member_earnings_ledger%rowtype;
  v_id uuid;
  v_existing public.member_earnings_ledger%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Trusted server verification required';
  end if;
  if p_earning_id is null
     or p_reversal_event_key is null or length(btrim(p_reversal_event_key)) not between 8 and 180
     or p_reason is null or length(btrim(p_reason)) not between 3 and 500 then
    raise exception 'A valid reversal reference and reason are required';
  end if;

  select * into v_original from public.member_earnings_ledger
   where id = p_earning_id and event_type = 'earning'
   for update;
  if not found then raise exception 'Original earning entry not found'; end if;

  insert into public.member_earnings_ledger(
    member_user_id, service_key, source_type, source_ref, source_event_key,
    event_type, currency, gross_amount, platform_commission, member_amount,
    commission_rate, reverses_entry_id, reason
  ) values (
    v_original.member_user_id, v_original.service_key, v_original.source_type,
    v_original.source_ref, btrim(p_reversal_event_key), 'reversal', v_original.currency,
    -v_original.gross_amount, -v_original.platform_commission, -v_original.member_amount,
    v_original.commission_rate, v_original.id, btrim(p_reason)
  )
  on conflict (source_event_key) do nothing
  returning id into v_id;

  if v_id is not null then return v_id; end if;
  select * into v_existing from public.member_earnings_ledger
   where source_event_key = btrim(p_reversal_event_key);
  if v_existing.event_type <> 'reversal'
     or v_existing.reverses_entry_id <> v_original.id
     or v_existing.gross_amount <> -v_original.gross_amount then
    raise exception 'Idempotency key already used for a different reversal';
  end if;
  return v_existing.id;
end;
$$;

revoke all on function public.record_member_earning(uuid,text,text,text,text,numeric,text) from public, anon, authenticated;
revoke all on function public.reverse_member_earning(uuid,text,text) from public, anon, authenticated;
grant execute on function public.record_member_earning(uuid,text,text,text,text,numeric,text) to service_role;
grant execute on function public.reverse_member_earning(uuid,text,text) to service_role;
