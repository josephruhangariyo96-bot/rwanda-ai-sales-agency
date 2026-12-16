-- Make member withdrawal submissions idempotent across retries and double taps.
-- A stable client UUID returns the original request; it cannot be reused for changed details.
alter table public.wallet_withdrawal_requests
  add column if not exists request_reference uuid not null default gen_random_uuid();

create unique index if not exists wallet_withdrawal_request_reference_uidx
  on public.wallet_withdrawal_requests(request_reference);

drop function if exists public.wallet_submit_withdrawal(text, numeric, text, text);

create function public.wallet_submit_withdrawal(
  p_currency text,
  p_amount numeric,
  p_method text,
  p_destination text,
  p_reference uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid;
  v_balance numeric;
  v_request uuid;
  v_entry uuid;
  v_existing public.wallet_withdrawal_requests%rowtype;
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
    -- IS DISTINCT FROM treats NULL as a mismatch; ordinary <> can yield NULL,
    -- which PL/pgSQL IF would treat as false and accidentally accept a malformed retry.
    if v_existing.user_id is distinct from auth.uid()
       or v_existing.currency is distinct from p_currency
       or v_existing.amount is distinct from p_amount
       or v_existing.method is distinct from p_method
       or v_existing.destination is distinct from v_destination then
      raise exception 'Withdrawal reference already used for different request details'
        using errcode = '22023';
    end if;
    return v_existing.id;
  end if;

  -- SQL NOT IN returns NULL for a NULL input; reject NULL explicitly before
  -- currency/method comparisons so malformed RPC calls fail closed.
  if p_currency is null or p_currency not in ('USD','RWF','USDT')
     or p_amount is null or p_amount <= 0 or p_amount > 100000000 then
    raise exception 'Invalid currency or amount' using errcode = '22023';
  end if;
  if (p_currency = 'RWF' and p_amount <> trunc(p_amount))
     or (p_currency = 'USDT' and p_amount <> round(p_amount, 6))
     or (p_currency = 'USD' and p_amount <> round(p_amount, 8)) then
    raise exception 'Invalid precision for selected currency' using errcode = '22023';
  end if;
  if p_method is null or p_method not in ('momo','usdt_trc20')
     or length(v_destination) < 6 or length(v_destination) > 200 then
    raise exception 'Invalid withdrawal destination' using errcode = '22023';
  end if;
  if (p_method = 'momo' and p_currency <> 'RWF')
     or (p_method = 'usdt_trc20' and p_currency <> 'USDT') then
    raise exception 'MTN MoMo withdrawals must use RWF and USDT TRC20 withdrawals must use USDT'
      using errcode = '22023';
  end if;

  insert into public.wallet_accounts(user_id,currency)
  values(auth.uid(),p_currency)
  on conflict(user_id,currency) do nothing;

  select id into v_account
    from public.wallet_accounts
   where user_id = auth.uid() and currency = p_currency
   for update;

  select coalesce(sum(amount),0) into v_balance
    from public.wallet_ledger
   where account_id = v_account;

  if v_balance < p_amount then
    raise exception 'Insufficient available balance' using errcode = '22023';
  end if;

  insert into public.wallet_withdrawal_requests(
    user_id,currency,amount,method,destination,request_reference
  ) values (
    auth.uid(),p_currency,p_amount,p_method,v_destination,p_reference
  ) returning id into v_request;

  insert into public.wallet_ledger(
    account_id,user_id,currency,entry_type,amount,reference,description,created_by
  ) values (
    v_account,auth.uid(),p_currency,'withdrawal_reserve',-p_amount,
    v_request::text,'Withdrawal reserved pending admin payout',auth.uid()
  ) returning id into v_entry;

  update public.wallet_withdrawal_requests
     set ledger_debit_id = v_entry
   where id = v_request;

  return v_request;
end;
$$;

revoke all on function public.wallet_submit_withdrawal(text,numeric,text,text,uuid)
  from public, anon;
grant execute on function public.wallet_submit_withdrawal(text,numeric,text,text,uuid)
  to authenticated;
