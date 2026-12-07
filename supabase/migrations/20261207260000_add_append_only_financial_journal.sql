-- Append-only company financial journal foundation. No balances or payouts are created here.
create table if not exists public.crypto_financial_accounts (
  account_code text primary key,
  account_name text not null,
  account_class text not null check (account_class in ('asset','liability','equity','revenue','expense')),
  is_member_controlled boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.crypto_financial_accounts (account_code, account_name, account_class, is_member_controlled)
values
 ('company_cash','Company cash','asset',false),
 ('provider_receivable','Provider receivable','asset',false),
 ('member_pending_liability','Member pending rewards','liability',true),
 ('member_available_liability','Member available rewards','liability',true),
 ('member_withdrawal_liability','Member withdrawals in process','liability',true),
 ('partner_revenue','Partner revenue','revenue',false),
 ('subscription_revenue','Subscription revenue','revenue',false),
 ('service_fee_revenue','Service fee revenue','revenue',false),
 ('provider_fees','Provider and network fees','expense',false),
 ('payment_processing_fees','Payment processing fees','expense',false),
 ('operating_expenses','Operating expenses','expense',false),
 ('refunds_payable','Refunds and chargebacks','liability',false),
 ('reconciliation_suspense','Reconciliation suspense','asset',false)
on conflict (account_code) do nothing;

create table if not exists public.crypto_financial_transactions (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique check (length(event_key) between 1 and 200),
  event_type text not null check (event_type in (
    'provider_payout_received','partner_commission_received','subscription_payment_received',
    'operating_expense','member_reward_accrual','member_withdrawal_reserved',
    'member_withdrawal_paid','member_withdrawal_failed','refund','reversal'
  )),
  asset_code text not null check (asset_code ~ '^[A-Z0-9]{2,12}$'),
  effective_at timestamptz not null,
  source_system text not null check (length(source_system) between 1 and 80),
  source_reference text,
  postings_payload jsonb not null check (jsonb_typeof(postings_payload) = 'array'),
  status text not null default 'posted' check (status in ('posted','reversed')),
  reverses_transaction_id uuid references public.crypto_financial_transactions(id),
  created_at timestamptz not null default now()
);

create table if not exists public.crypto_financial_postings (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.crypto_financial_transactions(id) on delete restrict,
  account_code text not null references public.crypto_financial_accounts(account_code),
  side text not null check (side in ('debit','credit')),
  amount numeric(30,12) not null check (amount > 0),
  asset_code text not null check (asset_code ~ '^[A-Z0-9]{2,12}$'),
  member_id uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists crypto_financial_postings_account_created_idx
  on public.crypto_financial_postings(account_code, created_at desc);
create index if not exists crypto_financial_postings_member_created_idx
  on public.crypto_financial_postings(member_id, created_at desc)
  where member_id is not null;
create index if not exists crypto_financial_transactions_created_idx
  on public.crypto_financial_transactions(created_at desc);

alter table public.crypto_financial_accounts enable row level security;
alter table public.crypto_financial_transactions enable row level security;
alter table public.crypto_financial_postings enable row level security;

revoke all on public.crypto_financial_accounts from public, anon, authenticated;
revoke all on public.crypto_financial_transactions from public, anon, authenticated;
revoke all on public.crypto_financial_postings from public, anon, authenticated;
grant select on public.crypto_financial_accounts to authenticated;
grant select on public.crypto_financial_transactions to authenticated;
grant select on public.crypto_financial_postings to authenticated;

drop policy if exists "Members read own financial postings" on public.crypto_financial_postings;
create policy "Members read own financial postings"
on public.crypto_financial_postings for select to authenticated
using (member_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins read financial transactions" on public.crypto_financial_transactions;
create policy "Admins read financial transactions"
on public.crypto_financial_transactions for select to authenticated
using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Authenticated read financial chart" on public.crypto_financial_accounts;
create policy "Authenticated read financial chart"
on public.crypto_financial_accounts for select to authenticated
using (true);

create or replace function public.reject_crypto_financial_journal_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'financial_journal_is_append_only' using errcode = '55000';
end;
$$;

drop trigger if exists crypto_financial_transactions_immutable on public.crypto_financial_transactions;
create trigger crypto_financial_transactions_immutable
before update or delete on public.crypto_financial_transactions
for each row execute function public.reject_crypto_financial_journal_mutation();

drop trigger if exists crypto_financial_postings_immutable on public.crypto_financial_postings;
create trigger crypto_financial_postings_immutable
before update or delete on public.crypto_financial_postings
for each row execute function public.reject_crypto_financial_journal_mutation();

create or replace function public.post_crypto_financial_transaction(
  p_event_key text,
  p_event_type text,
  p_asset_code text,
  p_effective_at timestamptz,
  p_source_system text,
  p_source_reference text,
  p_postings jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transaction_id uuid;
  v_existing public.crypto_financial_transactions%rowtype;
  v_item jsonb;
  v_count integer := 0;
  v_debits numeric := 0;
  v_credits numeric := 0;
  v_account_code text;
  v_side text;
  v_amount numeric;
  v_member_id uuid;
begin
  if p_event_key is null or length(p_event_key) not between 1 and 200
     or p_event_type not in (
       'provider_payout_received','partner_commission_received','subscription_payment_received',
       'operating_expense','member_reward_accrual','member_withdrawal_reserved',
       'member_withdrawal_paid','member_withdrawal_failed','refund','reversal'
     )
     or p_asset_code is null or p_asset_code !~ '^[A-Z0-9]{2,12}$'
     or p_effective_at is null
     or p_source_system is null or length(p_source_system) not between 1 and 80
     or p_postings is null or jsonb_typeof(p_postings) <> 'array'
     or jsonb_array_length(p_postings) not between 2 and 50 then
    raise exception 'invalid_financial_transaction' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_postings)
  loop
    v_count := v_count + 1;
    if jsonb_typeof(v_item) <> 'object'
       or not (v_item ? 'account_code')
       or not (v_item ? 'side')
       or not (v_item ? 'amount')
       or jsonb_typeof(v_item->'account_code') <> 'string'
       or jsonb_typeof(v_item->'side') <> 'string'
       or jsonb_typeof(v_item->'amount') <> 'number' then
      raise exception 'invalid_financial_posting' using errcode = '22023';
    end if;

    v_account_code := v_item->>'account_code';
    v_side := v_item->>'side';
    v_amount := (v_item->>'amount')::numeric;
    v_member_id := null;
    if v_item ? 'member_id' and jsonb_typeof(v_item->'member_id') <> 'null' then
      if jsonb_typeof(v_item->'member_id') <> 'string' then
        raise exception 'invalid_financial_member_id' using errcode = '22023';
      end if;
      v_member_id := (v_item->>'member_id')::uuid;
    end if;

    if v_side not in ('debit','credit')
       or v_amount <= 0
       or v_amount > 999999999999999999.999999999999
       or scale(v_amount) > 12
       or not exists (
         select 1
         from public.crypto_financial_accounts a
         where a.account_code = v_account_code
           and (
             (a.is_member_controlled = true and v_member_id is not null)
             or (a.is_member_controlled = false and v_member_id is null)
           )
       ) then
      raise exception 'invalid_financial_posting' using errcode = '22023';
    end if;
    if v_side = 'debit' then v_debits := v_debits + v_amount;
    else v_credits := v_credits + v_amount;
    end if;
  end loop;

  if v_count < 2 or v_debits <> v_credits then
    raise exception 'unbalanced_financial_transaction' using errcode = '22023';
  end if;

  insert into public.crypto_financial_transactions(
    event_key,event_type,asset_code,effective_at,source_system,source_reference,postings_payload
  ) values (
    p_event_key,p_event_type,p_asset_code,p_effective_at,p_source_system,
    nullif(p_source_reference,''),p_postings
  )
  on conflict (event_key) do nothing
  returning id into v_transaction_id;

  if v_transaction_id is null then
    select * into v_existing from public.crypto_financial_transactions t
    where t.event_key = p_event_key;
    if v_existing.event_type is distinct from p_event_type
       or v_existing.asset_code is distinct from p_asset_code
       or v_existing.effective_at is distinct from p_effective_at
       or v_existing.source_system is distinct from p_source_system
       or v_existing.source_reference is distinct from nullif(p_source_reference,'')
       or v_existing.postings_payload is distinct from p_postings then
      raise exception 'financial_event_key_payload_conflict' using errcode = '23505';
    end if;
    return jsonb_build_object('accepted', true, 'duplicate', true, 'transaction_id', v_existing.id);
  end if;

  for v_item in select value from jsonb_array_elements(p_postings)
  loop
    insert into public.crypto_financial_postings(
      transaction_id,account_code,side,amount,asset_code,member_id
    ) values (
      v_transaction_id,
      v_item->>'account_code',
      v_item->>'side',
      (v_item->>'amount')::numeric,
      p_asset_code,
      case when v_item ? 'member_id' and jsonb_typeof(v_item->'member_id') = 'string'
        then (v_item->>'member_id')::uuid else null end
    );
  end loop;

  return jsonb_build_object('accepted', true, 'duplicate', false, 'transaction_id', v_transaction_id);
end;
$$;

revoke all on function public.post_crypto_financial_transaction(text,text,text,timestamptz,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.post_crypto_financial_transaction(text,text,text,timestamptz,text,text,jsonb) to service_role;
revoke insert, update, delete on public.crypto_financial_transactions from service_role;
revoke insert, update, delete on public.crypto_financial_postings from service_role;
revoke insert, update, delete on public.crypto_financial_accounts from service_role;
revoke all on function public.reject_crypto_financial_journal_mutation() from public, anon, authenticated;
