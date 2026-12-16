-- Unified member wallet foundation. External payments are credited only after admin verification.
create table if not exists public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  currency text not null check (currency in ('USD','RWF','USDT')),
  created_at timestamptz not null default now(),
  unique (user_id, currency)
);

create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  currency text not null check (currency in ('USD','RWF','USDT')),
  entry_type text not null check (entry_type in ('deposit','withdrawal_reserve','withdrawal_refund','transfer_in','transfer_out','platform_commission','admin_adjustment')),
  amount numeric(20,8) not null check (amount <> 0),
  reference text not null,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (entry_type, reference)
);

create index if not exists wallet_ledger_user_created_idx on public.wallet_ledger(user_id, created_at desc);
create index if not exists wallet_ledger_account_created_idx on public.wallet_ledger(account_id, created_at desc);

create table if not exists public.wallet_deposit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  currency text not null check (currency in ('USD','RWF','USDT')),
  amount numeric(20,8) not null check (amount > 0),
  method text not null check (method in ('momo','usdt_trc20')),
  payer_reference text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists wallet_deposit_requests_status_idx on public.wallet_deposit_requests(status, created_at);

create table if not exists public.wallet_withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  currency text not null check (currency in ('USD','RWF','USDT')),
  amount numeric(20,8) not null check (amount > 0),
  method text not null check (method in ('momo','usdt_trc20')),
  destination text not null,
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  ledger_debit_id uuid references public.wallet_ledger(id),
  provider_reference text,
  admin_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists wallet_withdrawal_requests_status_idx on public.wallet_withdrawal_requests(status, created_at);

alter table public.wallet_accounts enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.wallet_deposit_requests enable row level security;
alter table public.wallet_withdrawal_requests enable row level security;

drop policy if exists "wallet_accounts_select_own" on public.wallet_accounts;
create policy "wallet_accounts_select_own" on public.wallet_accounts for select to authenticated using (user_id = auth.uid());
drop policy if exists "wallet_ledger_select_own" on public.wallet_ledger;
create policy "wallet_ledger_select_own" on public.wallet_ledger for select to authenticated using (user_id = auth.uid());
drop policy if exists "wallet_deposits_select_own" on public.wallet_deposit_requests;
create policy "wallet_deposits_select_own" on public.wallet_deposit_requests for select to authenticated using (user_id = auth.uid() or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role::text = 'admin'));
drop policy if exists "wallet_withdrawals_select_own" on public.wallet_withdrawal_requests;
create policy "wallet_withdrawals_select_own" on public.wallet_withdrawal_requests for select to authenticated using (user_id = auth.uid() or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role::text = 'admin'));


drop policy if exists "wallet_accounts_admin_read" on public.wallet_accounts;
create policy "wallet_accounts_admin_read" on public.wallet_accounts for select to authenticated using (exists (select 1 from public.user_roles r where r.user_id=auth.uid() and r.role::text='admin'));
drop policy if exists "wallet_ledger_admin_read" on public.wallet_ledger;
create policy "wallet_ledger_admin_read" on public.wallet_ledger for select to authenticated using (exists (select 1 from public.user_roles r where r.user_id=auth.uid() and r.role::text='admin'));
grant select on public.wallet_accounts, public.wallet_ledger, public.wallet_deposit_requests, public.wallet_withdrawal_requests to authenticated;

create or replace function public.wallet_block_ledger_mutation()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
begin
  raise exception 'Wallet ledger is append-only';
end;
$$;
drop trigger if exists wallet_ledger_immutable on public.wallet_ledger;
create trigger wallet_ledger_immutable before update or delete on public.wallet_ledger
for each row execute function public.wallet_block_ledger_mutation();

create or replace function public.wallet_submit_deposit(p_currency text, p_amount numeric, p_method text, p_payer_reference text)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_currency not in ('USD','RWF','USDT') or p_amount is null or p_amount <= 0 or p_amount > 100000000 then raise exception 'Invalid currency or amount'; end if;
  if (p_currency = 'RWF' and p_amount <> trunc(p_amount))
     or (p_currency = 'USDT' and p_amount <> round(p_amount, 6))
     or (p_currency = 'USD' and p_amount <> round(p_amount, 8)) then
    raise exception 'Invalid precision for selected currency';
  end if;
  if p_method not in ('momo','usdt_trc20') or length(trim(coalesce(p_payer_reference,''))) < 4 or length(p_payer_reference) > 160 then raise exception 'Invalid payment details'; end if;
  if (p_method = 'momo' and p_currency <> 'RWF') or (p_method = 'usdt_trc20' and p_currency <> 'USDT') then raise exception 'MTN MoMo deposits must use RWF and USDT TRC20 deposits must use USDT'; end if;
  insert into public.wallet_deposit_requests(user_id,currency,amount,method,payer_reference)
  values(auth.uid(),p_currency,p_amount,p_method,trim(p_payer_reference)) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.wallet_submit_withdrawal(p_currency text, p_amount numeric, p_method text, p_destination text)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_account uuid; v_balance numeric; v_request uuid; v_entry uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_currency not in ('USD','RWF','USDT') or p_amount is null or p_amount <= 0 or p_amount > 100000000 then raise exception 'Invalid currency or amount'; end if;
  if (p_currency = 'RWF' and p_amount <> trunc(p_amount))
     or (p_currency = 'USDT' and p_amount <> round(p_amount, 6))
     or (p_currency = 'USD' and p_amount <> round(p_amount, 8)) then
    raise exception 'Invalid precision for selected currency';
  end if;
  if p_method not in ('momo','usdt_trc20') or length(trim(coalesce(p_destination,''))) < 6 or length(p_destination) > 200 then raise exception 'Invalid withdrawal destination'; end if;
  if (p_method = 'momo' and p_currency <> 'RWF') or (p_method = 'usdt_trc20' and p_currency <> 'USDT') then raise exception 'MTN MoMo withdrawals must use RWF and USDT TRC20 withdrawals must use USDT'; end if;
  insert into public.wallet_accounts(user_id,currency) values(auth.uid(),p_currency) on conflict(user_id,currency) do nothing;
  select id into v_account from public.wallet_accounts where user_id=auth.uid() and currency=p_currency for update;
  select coalesce(sum(amount),0) into v_balance from public.wallet_ledger where account_id=v_account;
  if v_balance < p_amount then raise exception 'Insufficient available balance'; end if;
  insert into public.wallet_withdrawal_requests(user_id,currency,amount,method,destination)
  values(auth.uid(),p_currency,p_amount,p_method,trim(p_destination)) returning id into v_request;
  insert into public.wallet_ledger(account_id,user_id,currency,entry_type,amount,reference,description,created_by)
  values(v_account,auth.uid(),p_currency,'withdrawal_reserve',-p_amount,v_request::text,'Withdrawal reserved pending admin payout',auth.uid())
  returning id into v_entry;
  update public.wallet_withdrawal_requests set ledger_debit_id=v_entry where id=v_request;
  return v_request;
end;
$$;

create or replace function public.wallet_transfer(p_to_user uuid, p_currency text, p_amount numeric, p_reference text default null)
returns uuid language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_from uuid; v_to uuid; v_ref uuid := gen_random_uuid(); v_balance numeric;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_to_user is null or p_to_user=auth.uid() or p_currency not in ('USD','RWF','USDT') or p_amount is null or p_amount <= 0 or p_amount > 100000000 then raise exception 'Invalid transfer'; end if;
  if not exists(select 1 from auth.users where id=p_to_user) then raise exception 'Recipient not found'; end if;
  insert into public.wallet_accounts(user_id,currency) values(auth.uid(),p_currency),(p_to_user,p_currency) on conflict(user_id,currency) do nothing;
  perform id from public.wallet_accounts where user_id in (auth.uid(),p_to_user) and currency=p_currency order by user_id for update;
  select id into v_from from public.wallet_accounts where user_id=auth.uid() and currency=p_currency;
  select id into v_to from public.wallet_accounts where user_id=p_to_user and currency=p_currency;
  select coalesce(sum(amount),0) into v_balance from public.wallet_ledger where account_id=v_from;
  if v_balance < p_amount then raise exception 'Insufficient available balance'; end if;
  insert into public.wallet_ledger(account_id,user_id,currency,entry_type,amount,reference,description,created_by)
  values(v_from,auth.uid(),p_currency,'transfer_out',-p_amount,v_ref::text,'Member transfer sent',auth.uid()),
        (v_to,p_to_user,p_currency,'transfer_in',p_amount,v_ref::text,'Member transfer received',auth.uid());
  return v_ref;
end;
$$;

create or replace function public.wallet_admin_review_deposit(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_req public.wallet_deposit_requests%rowtype; v_account uuid;
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role::text='admin') then raise exception 'Admin access required'; end if;
  if p_approve is null then raise exception 'Approval decision is required'; end if;
  select * into v_req from public.wallet_deposit_requests where id=p_request for update;
  if not found or v_req.status <> 'pending' then raise exception 'Pending deposit not found'; end if;
  if v_req.user_id = auth.uid() then raise exception 'Admins cannot review their own deposit requests'; end if;
  if p_approve then
    insert into public.wallet_accounts(user_id,currency) values(v_req.user_id,v_req.currency) on conflict(user_id,currency) do nothing;
    select id into v_account from public.wallet_accounts where user_id=v_req.user_id and currency=v_req.currency for update;
    insert into public.wallet_ledger(account_id,user_id,currency,entry_type,amount,reference,description,created_by)
    values(v_account,v_req.user_id,v_req.currency,'deposit',v_req.amount,v_req.id::text,'Admin-verified external deposit',auth.uid());
    update public.wallet_deposit_requests set status='approved',admin_note=p_note,reviewed_by=auth.uid(),reviewed_at=now() where id=p_request;
  else
    update public.wallet_deposit_requests set status='rejected',admin_note=p_note,reviewed_by=auth.uid(),reviewed_at=now() where id=p_request;
  end if;
end;
$$;

create or replace function public.wallet_admin_review_withdrawal(p_request uuid, p_paid boolean, p_provider_reference text default null, p_note text default null)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_req public.wallet_withdrawal_requests%rowtype; v_account uuid;
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role::text='admin') then raise exception 'Admin access required'; end if;
  if p_paid is null then raise exception 'Payout decision is required'; end if;
  select * into v_req from public.wallet_withdrawal_requests where id=p_request for update;
  if not found or v_req.status <> 'pending' then raise exception 'Pending withdrawal not found'; end if;
  if v_req.user_id = auth.uid() then raise exception 'Admins cannot review their own withdrawal requests'; end if;
  if p_paid then
    if length(btrim(coalesce(p_provider_reference,''))) < 4
       or length(btrim(coalesce(p_provider_reference,''))) > 160 then
      raise exception 'Provider transaction reference must be between 4 and 160 characters';
    end if;
    update public.wallet_withdrawal_requests set status='paid',provider_reference=trim(p_provider_reference),admin_note=p_note,reviewed_by=auth.uid(),reviewed_at=now() where id=p_request;
  else
    select id into v_account from public.wallet_accounts where user_id=v_req.user_id and currency=v_req.currency for update;
    insert into public.wallet_ledger(account_id,user_id,currency,entry_type,amount,reference,description,created_by)
    values(v_account,v_req.user_id,v_req.currency,'withdrawal_refund',v_req.amount,'withdrawal-refund:'||v_req.id::text,'Refund for rejected withdrawal',auth.uid());
    update public.wallet_withdrawal_requests set status='rejected',admin_note=p_note,reviewed_by=auth.uid(),reviewed_at=now() where id=p_request;
  end if;
end;
$$;

revoke all on function public.wallet_submit_deposit(text,numeric,text,text) from public;
revoke all on function public.wallet_submit_withdrawal(text,numeric,text,text) from public;
revoke all on function public.wallet_transfer(uuid,text,numeric,text) from public;
revoke all on function public.wallet_admin_review_deposit(uuid,boolean,text) from public;
revoke all on function public.wallet_admin_review_withdrawal(uuid,boolean,text,text) from public;
grant execute on function public.wallet_submit_deposit(text,numeric,text,text) to authenticated;
grant execute on function public.wallet_submit_withdrawal(text,numeric,text,text) to authenticated;
grant execute on function public.wallet_transfer(uuid,text,numeric,text) to authenticated;
grant execute on function public.wallet_admin_review_deposit(uuid,boolean,text) to authenticated;
grant execute on function public.wallet_admin_review_withdrawal(uuid,boolean,text,text) to authenticated;
