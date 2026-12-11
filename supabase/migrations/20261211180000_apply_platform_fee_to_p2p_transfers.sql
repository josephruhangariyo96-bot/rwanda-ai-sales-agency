-- Apply the configured 20% platform commission atomically to internal P2P transfers.
-- The sender is debited the gross amount; the recipient receives 80%; the fee is
-- recorded once in a protected platform revenue ledger.

create table if not exists public.wallet_p2p_revenue (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  sender_user_id uuid not null references auth.users(id) on delete restrict,
  recipient_user_id uuid not null references auth.users(id) on delete restrict,
  currency text not null check (currency in ('USD','RWF','USDT')),
  gross_amount numeric(20,8) not null check (gross_amount > 0),
  platform_fee numeric(20,8) not null check (platform_fee >= 0),
  recipient_amount numeric(20,8) not null check (recipient_amount > 0),
  commission_bps integer not null default 2000 check (commission_bps = 2000),
  created_at timestamptz not null default now(),
  constraint wallet_p2p_amounts_balance_check
    check (gross_amount = platform_fee + recipient_amount)
);

alter table public.wallet_p2p_revenue enable row level security;
drop policy if exists "wallet_p2p_revenue_admin_read" on public.wallet_p2p_revenue;
create policy "wallet_p2p_revenue_admin_read"
  on public.wallet_p2p_revenue for select to authenticated
  using (exists (
    select 1 from public.user_roles r
     where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  ));
grant select on public.wallet_p2p_revenue to authenticated;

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
  v_fee numeric;
  v_net numeric;
  v_existing_out public.wallet_ledger%rowtype;
  v_existing_in public.wallet_ledger%rowtype;
  v_existing_revenue public.wallet_p2p_revenue%rowtype;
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
  if not exists(select 1 from auth.users where id = p_to_user) then
    raise exception 'Recipient not found';
  end if;

  -- RWF uses whole units; USD and USDT retain up to 8 decimal places.
  v_fee := case when p_currency = 'RWF'
    then round(p_amount * 0.20, 0)
    else round(p_amount * 0.20, 8)
  end;
  v_net := p_amount - v_fee;
  if v_net <= 0 then raise exception 'Transfer amount is too small after platform commission'; end if;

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
    if not found then
      raise exception 'Transfer idempotency record is incomplete';
    end if;
    select r.* into v_existing_revenue from public.wallet_p2p_revenue r
     where r.reference = v_ref::text;
    if not found
       or v_existing_out.currency <> p_currency
       or v_existing_out.amount <> -p_amount
       or v_existing_in.currency <> p_currency
       or v_existing_in.amount <> v_net
       or v_existing_revenue.gross_amount <> p_amount
       or v_existing_revenue.platform_fee <> v_fee
       or v_existing_revenue.recipient_amount <> v_net
       or v_existing_revenue.sender_user_id <> auth.uid()
       or v_existing_revenue.recipient_user_id <> p_to_user then
      raise exception 'Idempotency reference already used for a different transfer';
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
      'P2P transfer sent (includes 20% platform fee)',auth.uid()),
    (v_to,p_to_user,p_currency,'transfer_in',v_net,v_ref::text,
      'P2P transfer received (after 20% platform fee)',auth.uid());

  insert into public.wallet_p2p_revenue(
    reference,sender_user_id,recipient_user_id,currency,
    gross_amount,platform_fee,recipient_amount,commission_bps
  ) values (
    v_ref::text,auth.uid(),p_to_user,p_currency,
    p_amount,v_fee,v_net,2000
  );

  return v_ref;
end;
$$;

revoke all on function public.wallet_transfer(uuid,text,numeric,text) from public, anon;
grant execute on function public.wallet_transfer(uuid,text,numeric,text) to authenticated;
