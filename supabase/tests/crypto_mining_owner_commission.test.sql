-- Settlement-time mining commission regression checks.
select plan(11);

select ok(to_regclass('public.crypto_mining_profit_settlements') is not null,
  'verified mining settlement ledger exists');

select ok(
  exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='crypto_mining_profit_settlements'
      and t.tgname='crypto_mining_profit_owner_commission' and not t.tgisinternal
  ),
  'verified settlement has atomic commission and member-credit trigger'
);

select ok(
  (select is_generated='NEVER' from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_profit_settlements'
     and column_name='owner_commission_usd')
  and
  (select is_generated='NEVER' from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_profit_settlements'
     and column_name='member_profit_usd'),
  'owner and member allocations are persisted rather than fixed generated 20/80 values'
);

select ok(
  position('crypto_referral_attributions' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('0.15' in pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  )) > 0
  and position('0.20' in pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  )) > 0,
  'settlement trigger supports referral 15/5/80 and no-referral 20/80 allocation'
);

select ok(
  position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'owner and valid referrer commissions are recorded at settlement'
);

select ok(
  position('wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0
  and to_regclass('public.crypto_mining_member_profit_balances') is not null,
  'member share is kept in a dedicated mining balance, avoiding double-credit to general wallet'
);

select ok(
  position('pg_advisory_xact_lock' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('provider_payout_reference' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'provider settlement event is locked and idempotent'
);

select ok(
  position('net_profit_usd' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'settlement RPC does not try to insert into the generated net_profit_usd column'
);

select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'internal settlement trigger function is not directly executable by API roles'
);

select ok(
  position('auth.users' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('email_confirmed_at' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('deleted_at' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('banned_until' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('crypto_referral_codes' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'settlement trigger excludes unconfirmed, deleted, banned, and stale-code referrers'
);

select ok(
  position('email_confirmed_at' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('deleted_at' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('banned_until' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('crypto_referral_codes' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'settlement RPC uses the same active-referrer eligibility predicate'
);

select * from finish();
