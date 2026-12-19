begin;

select plan(3);

select ok(
  not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.crypto_mining_profit_settlements'::regclass
      and tgname = 'crypto_mining_profit_owner_commission'
      and not tgisinternal
  ),
  'settlement inserts cannot invoke the legacy immediate 20/80 wallet-credit trigger'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.capture_crypto_mining_profit_owner_commission()',
    'EXECUTE'
  )
  and not has_function_privilege(
    'authenticated',
    'public.capture_crypto_mining_profit_owner_commission()',
    'EXECUTE'
  ),
  'API roles cannot invoke the retired settlement-time commission function directly'
);

select ok(
  position(
    'does not credit member wallets or owner commissions'
    in obj_description(
      'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure,
      'pg_proc'
    )
  ) > 0,
  'settlement RPC documents evidence-only behavior pending withdrawal allocation'
);

select * from finish();

rollback;
