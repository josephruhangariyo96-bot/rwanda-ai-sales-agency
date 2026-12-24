-- Regression checks for settlement-time mining commission allocation.
-- Only verified realized net profit is split; contract purchase principal is not.
select plan(8);

select ok(to_regclass('public.crypto_mining_platform_revenue') is not null,
  'legacy mining purchase revenue table remains available for compatibility');
select ok(to_regclass('public.crypto_mining_profit_settlements') is not null,
  'verified mining profit settlement ledger exists');
select ok(to_regprocedure('public.capture_crypto_mining_profit_owner_commission()') is not null,
  'settlement allocation trigger function exists');

select ok(
  exists (
    select 1 from pg_trigger t
    where t.tgrelid='public.crypto_mining_profit_settlements'::regclass
      and t.tgname='crypto_mining_profit_owner_commission' and not t.tgisinternal
  ),
  'verified profit settlement invokes the atomic commission allocation trigger'
);
select ok(
  not exists (
    select 1 from pg_trigger t
    where t.tgrelid='public.crypto_mining_platform_revenue'::regclass
      and t.tgname='crypto_mining_platform_revenue_owner_commission' and not t.tgisinternal
  ),
  'contract purchase principal does not trigger mining profit commission'
);
select ok(
  to_regprocedure('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)') is not null,
  'admin-only verified mining settlement RPC remains available'
);
select ok(
  position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0,
  'settlement trigger records owner/referrer allocations without duplicate general-wallet credits'
);
select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'internal settlement trigger function is not directly executable by API roles'
);

select * from finish();
