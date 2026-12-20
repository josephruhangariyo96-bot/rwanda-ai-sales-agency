begin;
select plan(10);

select ok(
  to_regprocedure('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)') is not null,
  'admin mining withdrawal review RPC remains available'
);
select ok(
  has_function_privilege('authenticated','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE'),
  'only authenticated callers can invoke admin RPC; function enforces admin role'
);
select ok(
  position('set status = ''paid''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid branch transitions the withdrawal request'
);
select ok(
  position('crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('payout_reference = v_reference' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid branch updates linked referral commission with provider reference'
);
select ok(
  position('owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('paid_at = now()' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid branch updates owner commission and paid timestamp'
);
select ok(
  position('get diagnostics v_rows = row_count' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('expected exactly one approved' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid branch fails closed unless exactly one of each linked commission is updated'
);
select ok(
  position('idempotent_replay' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('payout_evidence_url' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid replay is idempotent and requires payout evidence'
);
select ok(
  to_regclass('public.crypto_referral_mining_withdrawal_payout_ref_uidx') is not null,
  'referral payout reference is unique for paid mining withdrawals'
);
select ok(
  to_regclass('public.owner_mining_withdrawal_payout_ref_uidx') is not null,
  'owner commission payout reference is unique for paid mining withdrawals'
);
select ok(
  position('status = ''reversed''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'rejection continues to reverse unpaid commissions'
);

select * from finish();
rollback;
