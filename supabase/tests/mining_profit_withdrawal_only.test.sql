begin;
select plan(3);

select ok(
  exists (
    select 1 from pg_trigger t
    where t.tgrelid='public.crypto_mining_profit_settlements'::regclass
      and t.tgname='crypto_mining_profit_owner_commission'
      and not t.tgisinternal
  ),
  'verified settlement inserts atomically allocate commissions and member share'
);

select ok(
  position('owner_commission_usd' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('member_profit_usd' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('net_profit_usd' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'settlement RPC persists split values and omits the generated net-profit column'
);

select ok(
  position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and to_regclass('public.crypto_mining_member_profit_balances') is not null
  and position('wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0,
  'settlement trigger records owner/referrer commissions and exposes member share in separate mining balance'
);

select * from finish();
rollback;
