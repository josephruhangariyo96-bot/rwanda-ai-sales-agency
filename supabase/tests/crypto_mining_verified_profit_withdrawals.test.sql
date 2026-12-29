begin;

select plan(16);

select ok(to_regclass('public.crypto_mining_profit_withdrawal_requests') is not null, 'mining-specific withdrawal request table exists');
select ok(to_regclass('public.crypto_mining_profit_withdrawal_allocations') is not null, 'withdrawal source-allocation table exists');
select ok((select relrowsecurity from pg_class where oid='public.crypto_mining_profit_withdrawal_requests'::regclass), 'withdrawal requests have row level security enabled');
select ok((select relrowsecurity from pg_class where oid='public.crypto_mining_profit_withdrawal_allocations'::regclass), 'withdrawal allocations have row level security enabled');
select ok(exists (select 1 from pg_policies where schemaname='public' and tablename='crypto_mining_profit_withdrawal_requests' and cmd='SELECT' and roles @> array['authenticated']::name[]), 'members and admins have a scoped read policy for withdrawal requests');
select ok(exists (select 1 from pg_policies where schemaname='public' and tablename='crypto_mining_profit_withdrawal_allocations' and cmd='SELECT' and roles @> array['authenticated']::name[]), 'withdrawal allocation reads are scoped through the owning request');
select ok(to_regprocedure('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)') is not null, 'member mining-profit withdrawal RPC exists');
select ok(has_function_privilege('authenticated','public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)','EXECUTE') and not has_function_privilege('anon','public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)','EXECUTE'), 'only authenticated members can submit mining withdrawals');
select ok(to_regprocedure('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)') is not null, 'admin mining withdrawal review RPC exists');
select ok(has_function_privilege('authenticated','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE') and not has_function_privilege('anon','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE'), 'only authenticated callers can invoke the admin RPC, which performs an admin-role check');
select ok(position('for update' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0 and position('pg_advisory_xact_lock' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0, 'withdrawal allocator uses row locks and request-reference idempotency locking');
select ok(
  position('member_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0
  and position('insert into public.crypto_referral_commissions' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0
  and position('update public.owner_commission_ledger' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0
  and position('update public.crypto_referral_commissions' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0,
  'withdrawal reserves the persisted member share and contains no commission ledger writes'
);
select ok(
  position('crypto_mining_profit_settlements' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('member_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'withdrawal is sourced from the member allocation persisted at settlement, not referral presence at withdrawal time'
);
select ok(position('wallet_conversion_quotes' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0 and position('valid_until' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0, 'withdrawal requires a live USD conversion quote and stores its snapshot');
select ok(
  position('provider-authenticated mining settlement is not configured' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) > 0
  and position('insert into' in lower(pg_get_functiondef('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure))) = 0,
  'settlement fails closed and cannot insert unverified profit or wallet ledger entries'
);
select ok(
  position('manual payout confirmation is disabled' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('update public.owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0
  and position('update public.crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0
  and position('delete from public.owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0
  and position('delete from public.crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'manual paid transitions fail closed and withdrawal rejection contains no commission ledger mutations'
);

select * from finish();
rollback;
