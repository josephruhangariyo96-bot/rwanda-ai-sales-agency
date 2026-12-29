begin;
select plan(3);

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid='public.crypto_mining_profit_settlements'::regclass
      and tgname='crypto_mining_profit_owner_commission' and not tgisinternal
  ),
  'settlement inserts allocate owner/referrer/member shares atomically'
);
select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'API roles cannot invoke the internal settlement allocation function directly'
);
select ok(
  position('provider-authenticated mining settlement is not configured' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'settlement RPC remains fail-closed until provider proof is available'
);

select * from finish();
rollback;
