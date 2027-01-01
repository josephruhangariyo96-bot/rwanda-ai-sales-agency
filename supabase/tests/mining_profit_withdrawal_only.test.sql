begin;

select plan(3);

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.crypto_mining_profit_settlements'::regclass
      and tgname = 'crypto_mining_profit_owner_commission'
      and not tgisinternal
  )
  and position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0,
  'settlement commission allocation never duplicates member profit into the general wallet'
);

select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'API roles cannot invoke the retired settlement-time commission function directly'
);

select ok(
  position('does not credit member wallets or owner commissions' in obj_description(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure,
    'pg_proc'
  )) > 0,
  'settlement RPC documents that it does not credit member wallets or owner commissions while provider verification is pending'
);

select * from finish();
rollback;
