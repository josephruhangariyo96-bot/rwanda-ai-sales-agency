begin;

select plan(18);

select ok(
  to_regclass('public.crypto_mining_profit_withdrawal_requests') is not null,
  'mining-specific withdrawal request table exists'
);
select ok(
  to_regclass('public.crypto_mining_profit_withdrawal_allocations') is not null,
  'withdrawal source-allocation table exists'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.crypto_mining_profit_withdrawal_requests'::regclass),
  'withdrawal requests have row level security enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.crypto_mining_profit_withdrawal_allocations'::regclass),
  'withdrawal allocations have row level security enabled'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='crypto_mining_profit_withdrawal_requests'
      and cmd='SELECT'
      and roles @> array['authenticated']::name[]
  ),
  'members and admins have a scoped read policy for withdrawal requests'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='crypto_mining_profit_withdrawal_allocations'
      and cmd='SELECT'
      and roles @> array['authenticated']::name[]
  ),
  'withdrawal allocation reads are scoped through the owning request'
);
select ok(
  to_regprocedure('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)') is not null,
  'member mining-profit withdrawal RPC exists'
);
select ok(
  has_function_privilege('authenticated','public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)','EXECUTE'),
  'only authenticated members can submit mining withdrawals'
);
select ok(
  to_regprocedure('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)') is not null,
  'admin mining withdrawal review RPC exists'
);
select ok(
  has_function_privilege('authenticated','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE'),
  'only authenticated callers can invoke the admin RPC, which performs an admin-role check'
);
select ok(
  position('for update' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('pg_advisory_xact_lock' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'withdrawal allocator uses row locks and request-reference idempotency locking'
);
select ok(
  position('0.05' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('0.15' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('0.20' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('0.80' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'withdrawal split supports no-referrer 20/80 and referrer 15/5/80 allocations'
);
select ok(
  position('crypto_referral_attributions' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('owner_commission_settings' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('v_referrer is null' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'referral attribution is optional while platform owner configuration remains required'
);
select ok(
  position('wallet_conversion_quotes' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('valid_until' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'withdrawal requires a live USD conversion quote and stores its snapshot'
);
select ok(
  position('net_profit_usd' in pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure)) > 0
  and position('wallet_ledger' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) = 0,
  'settlement persists realized net profit without crediting a wallet'
);
select ok(
  position('settlement_commissions_unchanged' in pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure)) > 0
  and position('reversed' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0
  and position('manual payout confirmation is disabled' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'withdrawal review leaves settlement-time commissions unchanged and blocks manual paid confirmation'
);

select ok(
  (select is_nullable = 'YES' from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_profit_withdrawal_requests'
     and column_name='referrer_user_id'),
  'withdrawal request schema permits a missing referrer'
);
select ok(
  position('referrer_user_id is null' in lower(pg_get_constraintdef((
    select oid from pg_constraint
    where conrelid='public.crypto_mining_profit_withdrawal_requests'::regclass
      and conname='crypto_mining_profit_withdrawal_split_check'
  )))) > 0,
  'split constraint validates the no-referrer owner 20/member 80 case'
);
select * from finish();
rollback;
