-- Credit only verified, service-role-created module revenue events.
-- The existing AFTER INSERT trigger records the owner's 20% commission in the
-- same transaction. This trigger credits the member's remaining 80% to wallet_ledger,
-- so wallet_submit_withdrawal can only reserve the net amount.
-- Marketplace and crypto-mining contract fees retain their dedicated ledgers.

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
    'member_earning'::text,
    'admin_adjustment'::text
  ]));

create or replace function public.credit_member_verified_module_earning()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rate_bps integer;
  v_member_amount numeric;
  v_account_id uuid;
  v_reference text := 'module-earning:' || new.id::text;
begin
  if new.currency not in ('USD', 'RWF', 'USDT') then
    raise exception 'Unsupported member wallet currency for verified earnings'
      using errcode = '22023';
  end if;

  select commission_rate_bps
    into v_rate_bps
  from public.owner_commission_settings
  where singleton = true
    and active = true;

  if v_rate_bps is distinct from 2000 then
    raise exception 'Active fixed 20 percent owner commission is required'
      using errcode = '22023';
  end if;

  -- Owner commission is recorded by module_verified_revenue_owner_commission.
  -- Member receives only the remainder, never the gross amount.
  v_member_amount := new.eligible_net_amount
    - round(new.eligible_net_amount * v_rate_bps / 10000, 12);

  if v_member_amount <= 0 then
    raise exception 'Verified earning leaves no positive member amount'
      using errcode = '22023';
  end if;

  insert into public.wallet_accounts (user_id, currency)
  values (new.member_user_id, new.currency)
  on conflict (user_id, currency) do nothing;

  select id
    into v_account_id
  from public.wallet_accounts
  where user_id = new.member_user_id
    and currency = new.currency
  for update;

  if v_account_id is null then
    raise exception 'Member wallet account could not be created';
  end if;

  insert into public.wallet_ledger (
    account_id,
    user_id,
    currency,
    entry_type,
    amount,
    reference,
    description,
    created_by
  ) values (
    v_account_id,
    new.member_user_id,
    new.currency,
    'member_earning',
    v_member_amount,
    v_reference,
    'Net member earning after 20% platform commission (' || new.module_key || ')',
    new.verified_by
  )
  on conflict (entry_type, reference) do nothing;

  return new;
end;
$function$;

revoke all on function public.credit_member_verified_module_earning()
  from public, anon, authenticated;

drop trigger if exists module_verified_revenue_member_wallet_credit
  on public.module_verified_revenue_events;

create trigger module_verified_revenue_member_wallet_credit
after insert on public.module_verified_revenue_events
for each row
execute function public.credit_member_verified_module_earning();

comment on function public.credit_member_verified_module_earning() is
  'Internal trigger: atomically credits 80% of eligible verified module revenue to the member wallet. The existing owner commission trigger records 20% in the same transaction. Not callable by clients.';
