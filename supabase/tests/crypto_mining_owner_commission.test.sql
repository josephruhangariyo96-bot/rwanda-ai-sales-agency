-- Structural regression checks for profit-only mining commission settlement.
-- Run after the full migration chain in a disposable Supabase database.
select plan(11);

select ok(
  to_regclass('public.crypto_mining_platform_revenue') is not null,
  'legacy mining revenue table remains available for compatibility'
);

select ok(
  to_regclass('public.crypto_mining_profit_settlements') is not null,
  'verified mining profit settlement ledger exists'
);

select ok(
  to_regprocedure('public.capture_crypto_mining_profit_owner_commission()') is not null,
  'profit-only owner commission trigger function exists'
);

select ok(
  not exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='crypto_mining_platform_revenue'
      and t.tgname='crypto_mining_platform_revenue_owner_commission'
      and not t.tgisinternal
  ),
  'contract purchase revenue no longer triggers an owner commission'
);

select ok(
  exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='crypto_mining_profit_settlements'
      and t.tgname='crypto_mining_profit_owner_commission'
      and not t.tgisinternal
      and (t.tgtype & 4) = 4
      and (t.tgtype & 2) = 0
  ),
  'owner commission is captured AFTER INSERT of a verified profit settlement'
);

select ok(
  (select p.prosecdef
     from pg_proc p
    where p.oid='public.capture_crypto_mining_profit_owner_commission()'::regprocedure),
  'profit commission trigger function runs with definer privileges'
);

select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'profit commission trigger function is not directly executable by API roles'
);

select ok(
  position('new.net_profit_usd' in pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure)) > 0
  and position('new.owner_commission_usd' in pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure)) > 0
  and position('new.member_profit_usd' in pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure)) > 0,
  'commission and member share are derived from verified net mining profit'
);

select ok(
  position('on conflict (owner_user_id, source_table, source_id) do nothing' in lower(pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure))) > 0,
  'profit commission capture is idempotent for each settlement'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid='public.wallet_ledger'::regclass
      and conname='wallet_ledger_entry_type_check'
      and pg_get_constraintdef(oid) like '%mining_profit%'
  ),
  'wallet ledger accepts verified mining profit credits'
);

select ok(
  position('mining-profit:' in pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure)) > 0
  and position('new.member_profit_usd' in pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure)) > 0
  and position('wallet_ledger' in pg_get_functiondef('public.capture_crypto_mining_profit_owner_commission()'::regprocedure)) > 0,
  'the 80 percent member share is credited to the member wallet ledger'
);

select * from finish();
