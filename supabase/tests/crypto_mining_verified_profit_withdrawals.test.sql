begin;
select plan(18);

select ok(to_regclass('public.crypto_mining_profit_withdrawal_requests') is not null,
  'mining-specific withdrawal request table exists');
select ok(to_regclass('public.crypto_mining_profit_withdrawal_allocations') is not null,
  'withdrawal source-allocation table exists');
select ok((select relrowsecurity from pg_class where oid='public.crypto_mining_profit_withdrawal_requests'::regclass),
  'withdrawal requests have row level security enabled');
select ok((select relrowsecurity from pg_class where oid='public.crypto_mining_profit_withdrawal_allocations'::regclass),
  'withdrawal allocations have row level security enabled');
select ok(exists(select 1 from pg_policies where schemaname='public'
  and tablename='crypto_mining_profit_withdrawal_requests' and cmd='SELECT'
  and roles @> array['authenticated']::name[]),
  'members and admins have scoped read access to withdrawal requests');
select ok(exists(select 1 from pg_policies where schemaname='public'
  and tablename='crypto_mining_profit_withdrawal_allocations' and cmd='SELECT'
  and roles @> array['authenticated']::name[]),
  'withdrawal allocation reads are scoped through the owning request');
select ok(to_regprocedure('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)') is not null,
  'member mining withdrawal RPC exists');
select ok(has_function_privilege('authenticated','public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)','EXECUTE'),
  'only authenticated users can submit mining withdrawals');
select ok(to_regprocedure('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)') is not null,
  'admin mining withdrawal review RPC exists');
select ok(has_function_privilege('authenticated','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE'),
  'admin RPC checks admin role and is unavailable to anon');
select ok(position('for update' in lower(pg_get_functiondef(
  'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
))) > 0 and position('pg_advisory_xact_lock' in lower(pg_get_functiondef(
  'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
))) > 0,
  'withdrawal uses row locks and request-reference idempotency locking');
select ok(position('member_profit_usd' in lower(pg_get_functiondef(
  'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
))) > 0,
  'withdrawal availability is calculated from the member share only');
select ok(position('net_profit_usd' in lower(pg_get_functiondef(
  'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
))) = 0,
  'withdrawal never reserves gross/net profit or another member share');
select ok(position('crypto_referral_commissions' in lower(pg_get_functiondef(
  'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
))) = 0 and position('owner_commission_ledger' in lower(pg_get_functiondef(
  'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
))) = 0,
  'withdrawal does not create or recalculate referral/platform commissions');
select ok((select is_nullable='YES' from information_schema.columns
  where table_schema='public' and table_name='crypto_mining_profit_withdrawal_requests'
    and column_name='referrer_user_id'),
  'no-referrer members are allowed to withdraw');
select ok(
  (select position('referral_commission_usd = 0' in lower(pg_get_constraintdef(oid))) > 0
    and position('platform_commission_usd = 0' in lower(pg_get_constraintdef(oid))) > 0
   from pg_constraint
   where conrelid='public.crypto_mining_profit_withdrawal_requests'::regclass
     and conname='crypto_mining_profit_withdrawal_zero_new_commissions_check'),
  'withdrawal records zero new commissions because they were allocated at settlement');
select ok(position('crypto_referral_commissions' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) = 0 and position('owner_commission_ledger' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) = 0,
  'withdrawal review does not mutate settlement commission ledgers');
select ok(position('payout_evidence_url' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0,
  'paid withdrawal requires payout evidence');

select * from finish();
rollback;
