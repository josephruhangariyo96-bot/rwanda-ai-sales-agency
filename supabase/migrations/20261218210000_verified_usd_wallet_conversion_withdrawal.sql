-- Admin-published, expiring FX quotes for USD mining-profit withdrawals.
-- Quotes are informational until the member explicitly converts and reserves funds.
create table if not exists public.wallet_conversion_quotes (
  id uuid primary key default gen_random_uuid(),
  source_currency text not null default 'USD' check (source_currency = 'USD'),
  target_currency text not null check (target_currency in ('RWF', 'USDT')),
  rate numeric(24, 10) not null check (rate > 0),
  source_label text not null check (length(btrim(source_label)) between 2 and 120),
  source_url text not null check (source_url ~ '^https://'),
  valid_until timestamptz not null,
  active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint wallet_conversion_quotes_expiry_check
    check (valid_until > created_at)
);

create unique index if not exists wallet_conversion_quotes_one_active_target_idx
  on public.wallet_conversion_quotes(target_currency)
  where active = true;

create index if not exists wallet_conversion_quotes_active_expiry_idx
  on public.wallet_conversion_quotes(active, valid_until desc);

alter table public.wallet_conversion_quotes enable row level security;

drop policy if exists "Members can read current wallet conversion quotes"
  on public.wallet_conversion_quotes;
create policy "Members can read current wallet conversion quotes"
  on public.wallet_conversion_quotes
  for select to authenticated
  using (
    (active = true and valid_until > now())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

revoke all on public.wallet_conversion_quotes from anon, authenticated;
grant select on public.wallet_conversion_quotes to authenticated;

alter table public.wallet_withdrawal_requests
  add column if not exists source_currency text,
  add column if not exists source_amount numeric(24, 8),
  add column if not exists conversion_quote_id uuid
    references public.wallet_conversion_quotes(id) on delete restrict;

alter table public.wallet_withdrawal_requests
  drop constraint if exists wallet_withdrawal_conversion_source_check;
alter table public.wallet_withdrawal_requests
  add constraint wallet_withdrawal_conversion_source_check
  check (
    (conversion_quote_id is null and source_currency is null and source_amount is null)
    or (
      conversion_quote_id is not null
      and source_currency is not null
      and source_currency = 'USD'
      and source_amount is not null
      and source_amount > 0
    )
  );

-- Extend the immutable ledger vocabulary for verified USD mining profit and conversions.
alter table public.wallet_ledger
  drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type = any (array[
    'deposit', 'withdrawal_reserve', 'withdrawal_refund',
    'transfer_in', 'transfer_out', 'platform_commission',
    'admin_adjustment', 'mining_profit', 'conversion_out', 'conversion_in'
  ]));

create or replace function public.wallet_get_active_conversion_quotes()
returns table (
  id uuid,
  source_currency text,
  target_currency text,
  rate numeric,
  source_label text,
  source_url text,
  valid_until timestamptz
)
language sql
stable
set search_path to ''
as $function$
  select q.id, q.source_currency, q.target_currency, q.rate,
         q.source_label, q.source_url, q.valid_until
    from public.wallet_conversion_quotes q
   where q.active = true
     and q.valid_until > now()
   order by q.target_currency;
$function$;

revoke all on function public.wallet_get_active_conversion_quotes() from public, anon;
grant execute on function public.wallet_get_active_conversion_quotes() to authenticated;

create or replace function public.admin_set_wallet_conversion_quote(
  p_target_currency text,
  p_rate numeric,
  p_source_label text,
  p_source_url text,
  p_valid_until timestamptz
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null
     or not public.has_role((select auth.uid()), 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_target_currency is null or p_target_currency not in ('RWF', 'USDT')
     or p_rate is null or p_rate <= 0 or p_rate > 1000000000
     or p_rate <> round(p_rate, 10)
     or p_source_label is null or length(btrim(p_source_label)) not between 2 and 120
     or p_source_url is null or p_source_url !~ '^https://'
     or length(btrim(p_source_url)) > 2000
     or p_valid_until is null
     or p_valid_until <= now()
     or p_valid_until > now() + interval '24 hours' then
    raise exception 'Invalid conversion quote. Use a positive rate and a verified HTTPS source valid for no more than 24 hours.'
      using errcode = '22023';
  end if;

  update public.wallet_conversion_quotes
     set active = false
   where target_currency = p_target_currency
     and active = true;

  insert into public.wallet_conversion_quotes (
    target_currency, rate, source_label, source_url, valid_until, created_by
  )
  values (
    p_target_currency, p_rate, btrim(p_source_label), btrim(p_source_url),
    p_valid_until, auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.admin_set_wallet_conversion_quote(text,numeric,text,text,timestamptz)
  from public, anon;
grant execute on function public.admin_set_wallet_conversion_quote(text,numeric,text,text,timestamptz)
  to authenticated;

create or replace function public.wallet_convert_and_submit_withdrawal(
  p_quote_id uuid,
  p_source_amount numeric,
  p_destination text,
  p_reference uuid
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_quote public.wallet_conversion_quotes%rowtype;
  v_existing public.wallet_withdrawal_requests%rowtype;
  v_source_account uuid;
  v_source_balance numeric;
  v_target_amount numeric;
  v_target_method text;
  v_request_id uuid;
  v_destination text := btrim(coalesce(p_destination, ''));
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_reference is null then
    raise exception 'A stable withdrawal request reference is required' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_reference::text, 0)
  );

  select * into v_existing
    from public.wallet_withdrawal_requests
   where request_reference = p_reference
   for update;

  if found then
    if v_existing.user_id is distinct from auth.uid()
       or v_existing.source_currency is distinct from 'USD'
       or v_existing.source_amount is distinct from p_source_amount
       or v_existing.conversion_quote_id is distinct from p_quote_id
       or v_existing.destination is distinct from v_destination then
      raise exception 'Withdrawal reference already used for different conversion details'
        using errcode = '22023';
    end if;
    return v_existing.id;
  end if;

  if p_quote_id is null
     or p_source_amount is null
     or p_source_amount <= 0
     or p_source_amount > 100000000
     or p_source_amount <> round(p_source_amount, 8)
     or length(v_destination) < 6
     or length(v_destination) > 200 then
    raise exception 'Invalid conversion withdrawal details' using errcode = '22023';
  end if;

  select * into v_quote
    from public.wallet_conversion_quotes
   where id = p_quote_id
     and active = true
     and valid_until > now()
   for update;

  if not found then
    raise exception 'The conversion quote has expired or is no longer active'
      using errcode = '22023';
  end if;

  if (v_quote.target_currency = 'USDT'
      and v_destination !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$')
     or (v_quote.target_currency = 'RWF'
      and v_destination !~ '^(07[0-9]{8}|\+?2507[0-9]{8})$') then
    raise exception 'Enter a valid TRC20 address or Rwanda MTN MoMo number'
      using errcode = '22023';
  end if;

  v_target_amount := case
    when v_quote.target_currency = 'RWF' then round(p_source_amount * v_quote.rate, 0)
    when v_quote.target_currency = 'USDT' then round(p_source_amount * v_quote.rate, 6)
    else 0
  end;

  if v_target_amount <= 0 then
    raise exception 'Converted amount is below the minimum payout precision'
      using errcode = '22023';
  end if;

  v_target_method := case
    when v_quote.target_currency = 'RWF' then 'momo'
    when v_quote.target_currency = 'USDT' then 'usdt_trc20'
  end;

  insert into public.wallet_accounts(user_id, currency)
  values (auth.uid(), 'USD')
  on conflict (user_id, currency) do nothing;

  select id into v_source_account
    from public.wallet_accounts
   where user_id = auth.uid()
     and currency = 'USD'
   for update;

  select coalesce(sum(amount), 0)
    into v_source_balance
    from public.wallet_ledger
   where account_id = v_source_account;

  if v_source_balance < p_source_amount then
    raise exception 'Insufficient USD balance for conversion'
      using errcode = '22023';
  end if;

  insert into public.wallet_ledger (
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  )
  values (
    v_source_account, auth.uid(), 'USD', 'conversion_out', -p_source_amount,
    'wallet-conversion-out:' || p_reference::text,
    'USD mining profit converted using an expiring admin-approved quote',
    auth.uid()
  );

  insert into public.wallet_accounts(user_id, currency)
  values (auth.uid(), v_quote.target_currency)
  on conflict (user_id, currency) do nothing;

  insert into public.wallet_ledger (
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  )
  select
    a.id, auth.uid(), v_quote.target_currency, 'conversion_in', v_target_amount,
    'wallet-conversion-in:' || p_reference::text,
    'Converted from USD using quote ' || p_quote_id::text,
    auth.uid()
  from public.wallet_accounts a
  where a.user_id = auth.uid()
    and a.currency = v_quote.target_currency;

  v_request_id := public.wallet_submit_withdrawal(
    v_quote.target_currency,
    v_target_amount,
    v_target_method,
    v_destination,
    p_reference
  );

  update public.wallet_withdrawal_requests
     set source_currency = 'USD',
         source_amount = p_source_amount,
         conversion_quote_id = p_quote_id
   where id = v_request_id
     and user_id = auth.uid();

  return v_request_id;
end;
$function$;

revoke all on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)
  from public, anon;
grant execute on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)
  to authenticated;

comment on table public.wallet_conversion_quotes is
  'Short-lived administrator-approved USD conversion quotes. Quotes are not automatic FX guarantees.';
comment on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid) is
  'Atomically converts a member USD wallet balance using an active admin quote, reserves the target currency for an external withdrawal, and stores the quote snapshot on the request.';
)
     or (v_quote.target_currency = 'RWF'
      and v_destination !~ '^(07[0-9]{8}|\+?2507[0-9]{8})
    when v_quote.target_currency = 'RWF' then round(p_source_amount * v_quote.rate, 0)
    when v_quote.target_currency = 'USDT' then round(p_source_amount * v_quote.rate, 6)
    else 0
  end;

  if v_target_amount <= 0 then
    raise exception 'Converted amount is below the minimum payout precision'
      using errcode = '22023';
  end if;

  v_target_method := case
    when v_quote.target_currency = 'RWF' then 'momo'
    when v_quote.target_currency = 'USDT' then 'usdt_trc20'
  end;

  insert into public.wallet_accounts(user_id, currency)
  values (auth.uid(), 'USD')
  on conflict (user_id, currency) do nothing;

  select id into v_source_account
    from public.wallet_accounts
   where user_id = auth.uid()
     and currency = 'USD'
   for update;

  select coalesce(sum(amount), 0)
    into v_source_balance
    from public.wallet_ledger
   where account_id = v_source_account;

  if v_source_balance < p_source_amount then
    raise exception 'Insufficient USD balance for conversion'
      using errcode = '22023';
  end if;

  insert into public.wallet_ledger (
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  )
  values (
    v_source_account, auth.uid(), 'USD', 'conversion_out', -p_source_amount,
    'wallet-conversion-out:' || p_reference::text,
    'USD mining profit converted using an expiring admin-approved quote',
    auth.uid()
  );

  insert into public.wallet_accounts(user_id, currency)
  values (auth.uid(), v_quote.target_currency)
  on conflict (user_id, currency) do nothing;

  insert into public.wallet_ledger (
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  )
  select
    a.id, auth.uid(), v_quote.target_currency, 'conversion_in', v_target_amount,
    'wallet-conversion-in:' || p_reference::text,
    'Converted from USD using quote ' || p_quote_id::text,
    auth.uid()
  from public.wallet_accounts a
  where a.user_id = auth.uid()
    and a.currency = v_quote.target_currency;

  v_request_id := public.wallet_submit_withdrawal(
    v_quote.target_currency,
    v_target_amount,
    v_target_method,
    v_destination,
    p_reference
  );

  update public.wallet_withdrawal_requests
     set source_currency = 'USD',
         source_amount = p_source_amount,
         conversion_quote_id = p_quote_id
   where id = v_request_id
     and user_id = auth.uid();

  return v_request_id;
end;
$function$;

revoke all on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)
  from public, anon;
grant execute on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)
  to authenticated;

comment on table public.wallet_conversion_quotes is
  'Short-lived administrator-approved USD conversion quotes. Quotes are not automatic FX guarantees.';
comment on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid) is
  'Atomically converts a member USD wallet balance using an active admin quote, reserves the target currency for an external withdrawal, and stores the quote snapshot on the request.';
) then
    raise exception 'Enter a valid TRC20 address or Rwanda MTN MoMo number'
      using errcode = '22023';
  end if;

  v_target_amount := case
    when v_quote.target_currency = 'RWF' then round(p_source_amount * v_quote.rate, 0)
    when v_quote.target_currency = 'USDT' then round(p_source_amount * v_quote.rate, 6)
    else 0
  end;

  if v_target_amount <= 0 then
    raise exception 'Converted amount is below the minimum payout precision'
      using errcode = '22023';
  end if;

  v_target_method := case
    when v_quote.target_currency = 'RWF' then 'momo'
    when v_quote.target_currency = 'USDT' then 'usdt_trc20'
  end;

  insert into public.wallet_accounts(user_id, currency)
  values (auth.uid(), 'USD')
  on conflict (user_id, currency) do nothing;

  select id into v_source_account
    from public.wallet_accounts
   where user_id = auth.uid()
     and currency = 'USD'
   for update;

  select coalesce(sum(amount), 0)
    into v_source_balance
    from public.wallet_ledger
   where account_id = v_source_account;

  if v_source_balance < p_source_amount then
    raise exception 'Insufficient USD balance for conversion'
      using errcode = '22023';
  end if;

  insert into public.wallet_ledger (
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  )
  values (
    v_source_account, auth.uid(), 'USD', 'conversion_out', -p_source_amount,
    'wallet-conversion-out:' || p_reference::text,
    'USD mining profit converted using an expiring admin-approved quote',
    auth.uid()
  );

  insert into public.wallet_accounts(user_id, currency)
  values (auth.uid(), v_quote.target_currency)
  on conflict (user_id, currency) do nothing;

  insert into public.wallet_ledger (
    account_id, user_id, currency, entry_type, amount, reference, description, created_by
  )
  select
    a.id, auth.uid(), v_quote.target_currency, 'conversion_in', v_target_amount,
    'wallet-conversion-in:' || p_reference::text,
    'Converted from USD using quote ' || p_quote_id::text,
    auth.uid()
  from public.wallet_accounts a
  where a.user_id = auth.uid()
    and a.currency = v_quote.target_currency;

  v_request_id := public.wallet_submit_withdrawal(
    v_quote.target_currency,
    v_target_amount,
    v_target_method,
    v_destination,
    p_reference
  );

  update public.wallet_withdrawal_requests
     set source_currency = 'USD',
         source_amount = p_source_amount,
         conversion_quote_id = p_quote_id
   where id = v_request_id
     and user_id = auth.uid();

  return v_request_id;
end;
$function$;

revoke all on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)
  from public, anon;
grant execute on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)
  to authenticated;

comment on table public.wallet_conversion_quotes is
  'Short-lived administrator-approved USD conversion quotes. Quotes are not automatic FX guarantees.';
comment on function public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid) is
  'Atomically converts a member USD wallet balance using an active admin quote, reserves the target currency for an external withdrawal, and stores the quote snapshot on the request.';
