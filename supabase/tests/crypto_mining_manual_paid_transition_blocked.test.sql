-- Structural guard: an admin-supplied reference or HTTPS URL cannot mark mining funds paid.
begin;
select plan(4);

select ok(
  to_regprocedure('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)') is not null,
  'mining withdrawal review RPC remains available'
);

select ok(
  position('manual payout confirmation is disabled' in lower(pg_get_functiondef(
    'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
  ))) > 0,
  'manual paid decision fails closed'
);

select ok(
  position('authenticated provider or chain event is required' in lower(pg_get_functiondef(
    'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
  ))) > 0,
  'paid transition explicitly requires independent provider or chain event'
);

select ok(
  position('status=''paid''' in lower(pg_get_functiondef(
    'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
  ))) = 0,
  'admin review RPC contains no paid status update'
);

select * from finish();
rollback;
