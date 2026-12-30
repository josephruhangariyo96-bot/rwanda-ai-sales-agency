-- Regression checks for mining settlement-time commission allocation.
-- The settlement trigger is installed, but the admin settlement RPC remains fail-closed
-- until provider-authenticated reward and payout verification is implemented.
select plan(13);

select ok(
  to_regclass('public.crypto_mining_platform_revenue') is not null,
  'legacy mining purchase revenue table remains available for compatibility'
);

select ok(
  to_regclass('public.crypto_mining_profit_settlements') is not null,
  'verified mining profit settlement ledger exists'
);

select ok(
  to_regprocedure('public.capture_crypto_mining_profit_owner_commission()') is not null,
  'settlement-time commission trigger function exists for verified settlement rows'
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
  'contract purchase revenue does not trigger mining commission'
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
  )
  and position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0,
  'verified settlement allocates commission once without an early general-wallet credit'
);

select ok(
  to_regprocedure('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)') is not null,
  'admin-only provider-evidence settlement RPC remains available'
);

select ok(
  position('wallet_ledger' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0
  and position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'settlement RPC records evidence without writing wallet or owner commission ledgers'
);

select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'retired trigger function is not directly executable by API roles'
);

select ok(
  position('v_expected_owner := round(new.net_profit_usd * 0.20, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('v_expected_member := round(new.net_profit_usd - v_expected_owner - v_expected_referral, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'no eligible referrer allocation is 20% owner and 80% member from verified net profit'
);

select ok(
  position('v_expected_owner := round(new.net_profit_usd * 0.15, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('v_expected_referral := round(new.net_profit_usd * 0.05, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'eligible referrer allocation is 15% owner, 5% referrer and 80% member'
);

select ok(
  position('u.email_confirmed_at is not null' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('u.deleted_at is null' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('u.banned_until is null or u.banned_until <= now()' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'referrer must be confirmed, not deleted and not currently banned'
);

select ok(
  position('provider-authenticated mining settlement is not configured' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('raise exception' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('insert into' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'final settlement RPC remains fail-closed and cannot create cash profit from manual evidence'
);

select ok(
  not has_function_privilege('anon','public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE')
  and has_function_privilege('authenticated','public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE'),
  'settlement RPC is unavailable to anon and performs its admin check for authenticated callers'
);

select * from finish();
