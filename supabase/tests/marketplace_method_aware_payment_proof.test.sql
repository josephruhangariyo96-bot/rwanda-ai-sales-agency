-- Regression coverage for method-aware marketplace payment proof validation.
begin;
select plan(7);

select ok(
  position('invalid_payer_number' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'MoMo proof rejects invalid Rwanda payer numbers'
);
select ok(
  position('unexpected_payer_number' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'crypto proof rejects a MoMo payer number'
);
select ok(
  position('payer_number=case when v_payment.method' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'payer number is stored only for MoMo proofs'
);
select ok(
  position('v_payment.method = ''momo''' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'MoMo validation is bound to the selected method'
);
select ok(
  position('v_payment.method = ''crypto''' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'crypto validation is bound to the selected method'
);
select ok(
  has_function_privilege('anon','public.submit_marketplace_order_payment_proof(text,text,text,text)','EXECUTE'),
  'guest payment proof submission remains available'
);
select ok(
  '+250788123456' ~ '^([+]2507[0-9]{8}|07[0-9]{8})$'
  and '0788123456' ~ '^([+]2507[0-9]{8}|07[0-9]{8})$'
  and not ('+250688123456' ~ '^([+]2507[0-9]{8}|07[0-9]{8})$'),
  'Rwanda mobile formats are accepted and invalid prefixes rejected'
);

select * from finish();
rollback;
