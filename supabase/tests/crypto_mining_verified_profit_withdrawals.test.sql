begin;

select plan(16);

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
  and position('0.80' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'withdrawal split is explicitly 5% referral, 15% platform and 80% member'
);
select ok(
  position('crypto_referral_attributions' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('owner_commission_settings' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'withdrawal requires a valid referral attribution and configured platform owner'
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
  position('p_decision not in (''approve'', ''reject'')' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('payout_evidence_url' in split_part(lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure)), 'as $function
  and position('status = ''reversed''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'manual paid decisions are blocked and withdrawal review leaves settlement-time commissions immutable'
);

select * from finish();
rollback;
, 2)) = 0
  and position('status = ''reversed''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'manual paid decisions are blocked and withdrawal review leaves settlement-time commissions immutable'
);

select * from finish();
rollback;
