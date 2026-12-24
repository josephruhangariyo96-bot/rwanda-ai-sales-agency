begin;
select plan(9);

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
  position('status=''paid''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid branch transitions the member withdrawal request'
);
select ok(
  position('update public.crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0
  and position('update public.owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'member payout never changes separately allocated owner or referral commission ledgers'
);
select ok(
  position('payout_evidence_url' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('provider_payout_reference' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'member payout records its own provider reference and evidence'
);
select ok(
  position('v_request.status <> ''approved''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('status=''approved''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'payout completion requires an approved withdrawal request'
);
select ok(
  position('idempotent_replay' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('payout_evidence_url' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'paid replay is idempotent and requires payout evidence'
);
select ok(
  position('status=''rejected''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('status in (''pending'',''approved'',''paid'')' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'rejected withdrawal releases its reservation without reversing settlement commissions'
);
select ok(
  position('crypto_audit_events' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'withdrawal decisions continue to be audited'
);

select * from finish();
rollback;
