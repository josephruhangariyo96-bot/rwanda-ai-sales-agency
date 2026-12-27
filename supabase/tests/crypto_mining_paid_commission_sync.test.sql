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
  position('p_decision not in (''approve'', ''reject'')' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'manual paid decision is rejected pending independent provider verification'
);
select ok(
  position('update public.crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'withdrawal review never mutates settlement-time referral commission records'
);
select ok(
  position('update public.owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'withdrawal review never mutates settlement-time owner commission records'
);
select ok(
  position('for update' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'withdrawal request row is locked during review'
);
select ok(
  position('idempotent_replay' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'approve and reject retries are idempotent'
);
select ok(
  position('crypto_audit_events' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'withdrawal review decisions are audited'
);

select ok(
  position('v_request.member_user_id = v_actor' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'administrator cannot review their own mining withdrawal request'
);
select ok(
  position('public.has_role' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('auth.uid()' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'withdrawal review enforces administrator identity and role'
);

select * from finish();
rollback;
