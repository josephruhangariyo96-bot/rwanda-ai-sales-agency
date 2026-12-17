-- Structural regression checks for the verified mining-revenue commission trigger.
-- Run after the full migration chain in a disposable Supabase database.
select plan(8);

select ok(
  to_regclass('public.crypto_mining_platform_revenue') is not null,
  'verified mining platform revenue table exists'
);

select ok(
  to_regprocedure('public.capture_crypto_mining_owner_commission()') is not null,
  'mining owner commission trigger function exists'
);

select ok(
  exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='crypto_mining_platform_revenue'
      and t.tgname='crypto_mining_platform_revenue_owner_commission'
      and not t.tgisinternal
      and (t.tgtype & 4) = 4
      and (t.tgtype & 2) = 2
  ),
  'commission trigger fires AFTER INSERT on verified mining revenue'
);

select ok(
  (select p.prosecdef
     from pg_proc p
    where p.oid='public.capture_crypto_mining_owner_commission()'::regprocedure),
  'commission trigger function runs with definer privileges'
);

select ok(
  exists (
    select 1
      from pg_proc p,
           unnest(coalesce(p.proconfig, array[]::text[])) as setting
     where p.oid='public.capture_crypto_mining_owner_commission()'::regprocedure
       and replace(setting, '"', '') = 'search_path=public, pg_temp'
  ),
  'commission trigger function pins its search_path'
);

select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_owner_commission()','EXECUTE'),
  'trigger function is not directly executable by API roles'
);

select ok(
  position('platform_revenue_usd' in pg_get_functiondef('public.capture_crypto_mining_owner_commission()'::regprocedure)) > 0
  and position('crypto_mining_purchase_requests' in pg_get_functiondef('public.capture_crypto_mining_owner_commission()'::regprocedure)) > 0,
  'commission is based on net platform revenue and attributed to the purchase member'
);

select ok(
  position('on conflict (owner_user_id, source_table, source_id) do nothing' in lower(pg_get_functiondef('public.capture_crypto_mining_owner_commission()'::regprocedure))) > 0,
  'commission capture is idempotent for each verified revenue row'
);

select * from finish();
