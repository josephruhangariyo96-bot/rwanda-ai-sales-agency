-- Credit members only their 80% share of verified module revenue.
-- The owner commission trigger and the wallet credit run in the same transaction.
alter table public.module_verified_revenue_events
  drop constraint if exists module_verified_revenue_events_currency_check;
alter table public.module_verified_revenue_events
  add constraint module_verified_revenue_events_currency_check
  check (currency = any (array['USD'::text, 'RWF'::text, 'USDT'::text]));

alter table public.wallet_ledger
  drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type = any (array[
    'deposit'::text,
    'withdrawal_reserve'::text,
    'withdrawal_refund'::text,
    'transfer_in'::text,
    'transfer_out'::text,
    'platform_commission'::text,
    'module_earning'::text,
    'admin_adjustment'::text
  ]));

create or replace function public.capture_module_verified_owner_commission()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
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

  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true
    and active = true;

  if v_owner_user_id is null or v_rate_bps is distinct from 2000 then
    raise exception 'Active 20 percent owner commission settings are required';
  end if;

  v_commission_amount := round(new.eligible_net_amount * v_rate_bps / 10000.0, v_scale);
  v_member_amount := round(new.eligible_net_amount, v_scale) - v_commission_amount;

  if v_commission_amount <= 0 or v_member_amount <= 0 then
    raise exception 'Verified revenue is too small to split into a 20 percent commission and member share';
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
      'member_wallet_share', v_member_amount
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  insert into public.wallet_accounts (user_id, currency)
  values (new.member_user_id, new.currency)
  on conflict (user_id, currency) do nothing;

  select id
    into v_wallet_account_id
  from public.wallet_accounts
  where user_id = new.member_user_id
    and currency = new.currency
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
    'Verified ' || replace(new.module_key, '_', ' ') || ' revenue after 20% owner commission',
    new.verified_by
  )
  on conflict (entry_type, reference) do nothing;

  return new;
end;
$function$;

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
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_id uuid;
  v_scale integer;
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

  if p_currency is null or p_currency not in ('USD', 'RWF', 'USDT') then
    raise exception 'Member earnings can only be settled in USD, RWF, or USDT';
  end if;

  v_scale := case p_currency
    when 'RWF' then 0
    when 'USDT' then 6
    else 8
  end;

  if p_member_user_id is null
    or p_gross_amount is null
    or p_eligible_net_amount is null
    or p_gross_amount <= 0
    or p_eligible_net_amount <= 0
    or p_eligible_net_amount > p_gross_amount
    or p_gross_amount <> round(p_gross_amount, v_scale)
    or p_eligible_net_amount <> round(p_eligible_net_amount, v_scale)
    or p_payment_method is null
    or p_payment_method not in ('mtn_momo', 'usdt_trc20', 'bank_transfer', 'other')
    or nullif(btrim(p_payment_reference), '') is null
    or nullif(btrim(p_fulfillment_reference), '') is null
    or jsonb_typeof(coalesce(p_evidence, '{}'::jsonb)) <> 'object'
    or nullif(btrim(coalesce(p_evidence, '{}'::jsonb)->>'evidence_note'), '') is null
  then
    raise exception 'Valid payment, fulfillment, and currency-precision evidence is required';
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
      and currency = p_currency;

    if v_id is null then
      raise exception 'Duplicate payment and fulfillment references conflict with an existing revenue event';
    end if;
  end if;

  return v_id;
end;
$function$;

create or replace function public.capture_verified_membership_owner_commission()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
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

  select owner_user_id, commission_rate_bps
    into v_owner_user_id, v_rate_bps
  from public.owner_commission_settings
  where singleton = true
    and active = true;

  if v_owner_user_id is null or v_rate_bps is distinct from 2000 then
    raise exception 'Active 20 percent owner commission settings are required';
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
      'verified_at', new.verified_at
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.capture_verified_membership_owner_commission() from public, anon, authenticated;
drop trigger if exists payment_request_capture_owner_commission on public.payment_requests;
create trigger payment_request_capture_owner_commission
after update of status on public.payment_requests
for each row execute function public.capture_verified_membership_owner_commission();
