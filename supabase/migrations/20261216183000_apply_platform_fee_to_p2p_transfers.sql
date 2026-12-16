-- Internal P2P transfers are 1:1. No platform commission is charged.
-- This migration replaces the earlier draft fee implementation before production use.

create or replace function public.wallet_transfer(
  p_to_user uuid,
  p_currency text,
  p_amount numeric,
  p_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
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
  if length(trim(coalesce(p_reference,''))) < 8 or length(p_reference) > 128 then
    raise exception 'A stable idempotency reference is required';
  end if;
  begin
    v_ref := trim(p_reference)::uuid;
  exception when invalid_text_representation then
    raise exception 'Transfer reference must be a UUID';
  end;
  if p_currency = 'RWF' and p_amount <> trunc(p_amount) then
    raise exception 'RWF transfers must use whole-number amounts';
  end if;
  if p_currency = 'USDT' and p_amount <> round(p_amount, 6) then
    raise exception 'USDT transfers support at most 6 decimal places';
  end if;
  if p_currency = 'USD' and p_amount <> round(p_amount, 8) then
    raise exception 'USD transfers support at most 8 decimal places';
  end if;
  if not exists(select 1 from auth.users where id = p_to_user) then
    raise exception 'Recipient not found';
  end if;

  insert into public.wallet_accounts(user_id,currency)
    values (auth.uid(),p_currency),(p_to_user,p_currency)
    on conflict(user_id,currency) do nothing;

  perform a.id
    from public.wallet_accounts a
   where a.user_id in (auth.uid(),p_to_user) and a.currency = p_currency
   order by a.user_id
   for update;

  select a.id into v_from from public.wallet_accounts a
   where a.user_id = auth.uid() and a.currency = p_currency;
  select a.id into v_to from public.wallet_accounts a
   where a.user_id = p_to_user and a.currency = p_currency;

  select l.* into v_existing_out from public.wallet_ledger l
   where l.entry_type = 'transfer_out' and l.reference = v_ref::text
     and l.user_id = auth.uid();
  if found then
    select l.* into v_existing_in from public.wallet_ledger l
     where l.entry_type = 'transfer_in' and l.reference = v_ref::text
       and l.user_id = p_to_user;
    if not found
       or v_existing_out.currency <> p_currency
       or v_existing_out.amount <> -p_amount
       or v_existing_in.currency <> p_currency
       or v_existing_in.amount <> p_amount then
      raise exception 'Idempotency reference already used for a different or incomplete transfer';
    end if;
    return v_ref;
  end if;

  select coalesce(sum(l.amount),0) into v_balance
    from public.wallet_ledger l where l.account_id = v_from;
  if v_balance < p_amount then raise exception 'Insufficient available balance'; end if;

  insert into public.wallet_ledger(
    account_id,user_id,currency,entry_type,amount,reference,description,created_by
  ) values
    (v_from,auth.uid(),p_currency,'transfer_out',-p_amount,v_ref::text,
      'P2P transfer sent',auth.uid()),
    (v_to,p_to_user,p_currency,'transfer_in',p_amount,v_ref::text,
      'P2P transfer received',auth.uid());

  return v_ref;
end;
$$;

revoke all on function public.wallet_transfer(uuid,text,numeric,text) from public, anon;
grant execute on function public.wallet_transfer(uuid,text,numeric,text) to authenticated;
