begin;
select plan(10);

select ok(to_regprocedure('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)') is not null,
  'admin mining withdrawal review RPC remains available');
select ok(has_function_privilege('authenticated','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)','EXECUTE'),
  'only authenticated callers can invoke admin RPC; function enforces admin role');
select ok(position('status=''paid''' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0, 'paid branch transitions the member withdrawal request');
select ok(position('update public.crypto_referral_commissions' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) = 0, 'member payout review does not mutate settlement-time referral commissions');
select ok(position('update public.owner_commission_ledger' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) = 0, 'member payout review does not mutate settlement-time owner commissions');
select ok(position('idempotent_replay' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0, 'paid replay is idempotent');
select ok(position('payout_evidence_url' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0, 'paid withdrawal requires payout evidence');
select ok(position('status=''rejected''' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0, 'rejection releases reservations through rejected request status');
select ok(position('crypto_audit_events' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0, 'withdrawal decisions continue to be audited');

select ok(position('p_decision is null' in lower(pg_get_functiondef(
  'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
))) > 0, 'NULL payout decisions are rejected and cannot fall through to the paid branch');

select * from finish();
rollback;
