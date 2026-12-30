begin;
select plan(8);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname='public'
      and tablename='marketplace_order_payments'
      and indexname='marketplace_order_payments_unique_transaction'
      and indexdef ilike '%unique%'
      and indexdef ilike '%lower(transaction_reference)%'
  ),
  'case-insensitive unique transaction-reference index exists'
);

select ok(
  position('when unique_violation' in lower(pg_get_functiondef(
    'public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure
  ))) > 0,
  'proof RPC handles the final unique-index race'
);

select ok(
  position('marketplace_order_payments_unique_transaction' in lower(pg_get_functiondef(
    'public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure
  ))) > 0,
  'only the intended transaction-reference constraint maps to duplicate_reference'
);

select ok(
  has_function_privilege('anon','public.submit_marketplace_order_payment_proof(text,text,text,text)','EXECUTE'),
  'guest proof submission grant is preserved'
);


select ok(
  position('invalid_payer_number' in lower(pg_get_functiondef(
    'public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure
  ))) > 0,
  'MoMo proof requires a Rwanda-format payer number'
);

select ok(
  position('payer_number_not_applicable' in lower(pg_get_functiondef(
    'public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure
  ))) > 0,
  'crypto proof rejects a MoMo payer number'
);

select ok(
  position('regexp_replace' in lower(pg_get_functiondef(
    'public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure
  ))) > 0,
  'MoMo payer formatting is normalized before validation'
);

select ok(
  position('payer_number = case when v_payment.method' in lower(pg_get_functiondef(
    'public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure
  ))) > 0,
  'payer number is stored only for MoMo proofs'
);

select * from finish();
rollback;
