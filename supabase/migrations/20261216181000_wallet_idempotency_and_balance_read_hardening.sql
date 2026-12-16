-- Harden unified wallet idempotency and balance reads.
-- Apply only after the foundational wallet migration has been reviewed.
-- External payment references are unique per rail; screenshots/client claims never credit funds.

create unique index if not exists wallet_deposit_provider_reference_uidx
  on public.wallet_deposit_requests (method, lower(btrim(payer_reference)));

create unique index if not exists wallet_withdrawal_provider_reference_uidx
  on public.wallet_withdrawal_requests (method, lower(btrim(provider_reference)))
  where provider_reference is not null;

create or replace function public.wallet_transfer(
  p_to_user uuid,
  p_currency text,
  p_amount numeric,
  p_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_from uuid;
  v_to uuid;
  v_ref uuid;
  v_balance numeric;
  v_existing_out public.wallet_ledger%rowtype;
  v_existing_in public.wallet_ledger%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_to_user is null or p_to_user = auth.uid()
     or p_currency not in ('USD','RWF','USDT')
     or p_amount is null or p_amount <= 0 or p_amount > 100000000 then
    raise exception 'Invalid transfer';
  end if;
  if (p_currency = 'RWF' and p_amount <> trunc(p_amount))
     or (p_currency = 'USDT' and p_amount <> round(p_amount, 6))
     or (p_currency = 'USD' and p_amount <> round(p_amount, 8)) then
    raise exception 'Invalid precision for selected currency';
  end if;
  if length(trim(coalesce(p_reference,''))) < 8 or length(p_reference) > 128 then
    raise exception 'A stable idempotency reference is required';
  end if;
  begin
    v_ref := trim(p_reference)::uuid;
  exception when invalid_text_representation then
    raise exception 'Transfer reference must be a UUID';
  end;
  if not exists(select 1 from auth.users where id = p_to_user) then
    raise exception 'Recipient not found';
  end if;

  insert into public.wallet_accounts(user_id,currency)
    values (auth.uid(),p_currency),(p_to_user,p_currency)
    on conflict(user_id,currency) do nothing;

  -- All balance-changing operations lock account rows in deterministic user order.
  perform id
    from public.wallet_accounts
   where user_id in (auth.uid(),p_to_user) and currency = p_currency
   order by user_id
   for update;

  select id into v_from from public.wallet_accounts
   where user_id = auth.uid() and currency = p_currency;
  select id into v_to from public.wallet_accounts
   where user_id = p_to_user and currency = p_currency;

  -- Repeated requests with the same key return the original result, but a key
  -- cannot be reused for a different amount, currency, or recipient.
  select * into v_existing_out from public.wallet_ledger
   where entry_type = 'transfer_out' and reference = v_ref::text
     and user_id = auth.uid();
  if found then
    select * into v_existing_in from public.wallet_ledger
     where entry_type = 'transfer_in' and reference = v_ref::text
       and user_id = p_to_user;
    if v_existing_out.currency <> p_currency
       or v_existing_out.amount <> -p_amount
       or not found
       or v_existing_in.currency <> p_currency
       or v_existing_in.amount <> p_amount then
      raise exception 'Idempotency reference already used for a different transfer';
    end if;
    return v_ref;
  end if;

  select coalesce(sum(amount),0) into v_balance
    from public.wallet_ledger where account_id = v_from;
  if v_balance < p_amount then raise exception 'Insufficient available balance'; end if;

  insert into public.wallet_ledger(
    account_id,user_id,currency,entry_type,amount,reference,description,created_by
  ) values
    (v_from,auth.uid(),p_currency,'transfer_out',-p_amount,v_ref::text,'Member transfer sent',auth.uid()),
    (v_to,p_to_user,p_currency,'transfer_in',p_amount,v_ref::text,'Member transfer received',auth.uid());

  return v_ref;
end;
$$;

-- Read-only balance RPC. SECURITY INVOKER ensures the existing RLS policies
-- restrict members to their own accounts and ledger rows.
create or replace function public.wallet_get_balances()
returns table(currency text, balance numeric)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select a.currency, coalesce(sum(l.amount),0)::numeric as balance
    from public.wallet_accounts a
    left join public.wallet_ledger l on l.account_id = a.id
   where a.user_id = auth.uid()
   group by a.currency
   order by a.currency;
$$;

revoke all on function public.wallet_transfer(uuid,text,numeric,text) from public;
grant execute on function public.wallet_transfer(uuid,text,numeric,text) to authenticated;
revoke all on function public.wallet_get_balances() from public;
grant execute on function public.wallet_get_balances() to authenticated;
