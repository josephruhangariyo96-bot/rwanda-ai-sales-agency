begin;

select plan(4);

select ok(
  to_regprocedure('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)') is not null,
  'legacy mining settlement RPC signature remains available for compatibility'
);

select ok(
  position('independently authenticated provider event' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) > 0,
  'manual settlement creation fails closed pending authenticated provider verification'
);

select ok(
  position('insert into public.crypto_mining_profit_settlements' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) = 0,
  'manual RPC cannot create a mining-profit settlement'
);

select ok(
  position('public.has_role' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) > 0
  and position('auth.uid()' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) > 0,
  'settlement RPC retains its administrator authorization check'
);

select * from finish();
rollback;
