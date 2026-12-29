begin;
select plan(6);

select ok(
  to_regprocedure('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)') is not null,
  'mining settlement RPC remains present for controlled admin workflow'
);

select ok(
  position('administrator access required' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('has_role' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'settlement RPC preserves the admin role guard'
);

select ok(
  position('provider-authenticated mining settlement is not configured' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'manual settlement fails closed until provider-authenticated verification exists'
);

select ok(
  position('insert into public.crypto_mining_profit_settlements' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0
  and position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0
  and position('insert into public.crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'unverified manual inputs cannot write profit or commission ledgers'
);

select ok(
  has_function_privilege('authenticated',
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE')
  and not has_function_privilege('anon',
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE'),
  'only authenticated role can reach the admin-guarded fail-closed RPC'
);

select ok(
  (select prosecdef from pg_proc
   where oid='public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure)
  and coalesce((select array_to_string(proconfig, ',') from pg_proc
   where oid='public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure),'')
   like '%search_path=%',
  'settlement RPC remains SECURITY DEFINER with a fixed search_path'
);

select * from finish();
rollback;
