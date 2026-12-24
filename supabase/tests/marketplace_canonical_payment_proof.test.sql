-- Structural regression checks for the consolidated guest payment proof RPC.
begin;
select plan(12);

select ok(
  position('invalid_payer_number' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'MoMo proof rejects invalid Rwanda payer numbers'
);
select ok(
  position('payer_number_not_applicable' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'crypto proof rejects a MoMo payer number'
);
select ok(
  position('payer_number=case when v_payment.method' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'payer number is stored only for MoMo proofs'
);
select ok(
  position('regexp_replace' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'MoMo payer formatting is normalized before validation'
);
select ok(
  position('when unique_violation' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'concurrent unique-index conflicts are caught'
);
select ok(
  position('marketplace_order_payments_unique_transaction' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'only the intended transaction-reference conflict is translated'
);
select ok(
  position('raise;' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'unrelated unique violations are re-raised'
);
select ok(
  position('limit 500' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'proof RPC performs bounded stale-attempt cleanup'
);
select ok(
  position('limit 500' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0,
  'lookup RPC performs bounded stale-attempt cleanup'
);
select ok(
  has_function_privilege('anon','public.submit_marketplace_order_payment_proof(text,text,text,text)','EXECUTE'),
  'guest payment proof submission remains available'
);
select ok(
  exists(select 1 from pg_indexes where schemaname='public'
    and tablename='marketplace_order_payments'
    and indexname='marketplace_order_payments_unique_transaction'
    and indexdef ilike '%unique%' and indexdef ilike '%lower(transaction_reference)%'),
  'case-insensitive unique transaction-reference index exists'
);
select ok(
  coalesce(array_to_string((select proconfig from pg_proc
    where oid='public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure),';'),'')
    ilike '%search_path=pg_catalog%',
  'security definer RPC pins its search_path'
);

select * from finish();
rollback;
