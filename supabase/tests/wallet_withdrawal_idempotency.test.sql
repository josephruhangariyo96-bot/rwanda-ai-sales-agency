-- Structural regression checks for the idempotent withdrawal RPC.
-- Run after wallet foundation + idempotency migrations in a disposable PostgreSQL database.
select plan(10);

select ok(
  to_regclass('public.wallet_withdrawal_requests') is not null
  and to_regclass('public.wallet_ledger') is not null,
  'wallet foundation tables exist'
);

select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema='public'
      and table_name='wallet_withdrawal_requests'
      and column_name='request_reference'
      and data_type='uuid'
      and is_nullable='NO'
  ),
  'withdrawal request_reference is a non-null UUID'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname='public'
      and tablename='wallet_withdrawal_requests'
      and indexdef ilike '%unique%'
      and indexdef ilike '%request_reference%'
  ),
  'withdrawal request_reference has a unique index'
);

select ok(
  to_regprocedure('public.wallet_submit_withdrawal(text,numeric,text,text,uuid)') is not null,
  'five-argument idempotent withdrawal RPC exists'
);

select ok(
  to_regprocedure('public.wallet_submit_withdrawal(text,numeric,text,text)') is null,
  'legacy non-idempotent withdrawal RPC is absent'
);

select ok(
  exists (
    select 1
    from pg_proc p,
         unnest(coalesce(p.proconfig, array[]::text[])) as setting
    where p.oid = 'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
      and replace(setting, '"', '') = 'search_path='
  ),
  'withdrawal RPC pins an empty search_path'
);

select ok(
  position(
    'pg_advisory_xact_lock' in pg_get_functiondef(
      'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
    )
  ) > 0
  and position(
    'request_reference' in pg_get_functiondef(
      'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
    )
  ) > 0
  and position(
    'withdrawal_reserve' in pg_get_functiondef(
      'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
    )
  ) > 0,
  'withdrawal RPC locks its idempotency key and reserves funds in the ledger'
);

select ok(
  position('v_existing.user_id is distinct from' in lower(pg_get_functiondef(
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
  ))) > 0
  and position('v_existing.currency is distinct from' in lower(pg_get_functiondef(
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
  ))) > 0
  and position('v_existing.amount is distinct from' in lower(pg_get_functiondef(
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
  ))) > 0
  and position('v_existing.method is distinct from' in lower(pg_get_functiondef(
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
  ))) > 0
  and position('v_existing.destination is distinct from' in lower(pg_get_functiondef(
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
  ))) > 0,
  'all five retry identity fields use NULL-safe comparisons'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)',
    'EXECUTE'
  ),
  'anonymous users cannot submit withdrawals'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)',
    'EXECUTE'
  ),
  'authenticated members can submit withdrawals'
);

select * from finish();
