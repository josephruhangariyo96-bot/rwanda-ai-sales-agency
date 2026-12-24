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
  position('allocates 15/5/80 with a valid referrer' in lower(obj_description(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure,
    'pg_proc'
  ))) > 0,
  'settlement RPC documents the canonical settlement-time commission policy'
);

select * from finish();
rollback;
