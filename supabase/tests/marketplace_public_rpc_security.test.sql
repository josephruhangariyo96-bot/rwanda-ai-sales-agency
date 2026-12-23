-- Regression coverage for intentionally public marketplace checkout RPCs.
-- These SECURITY DEFINER endpoints are required for guest checkout and payment proof.
-- Keep their fixed search_path, server-side validation, rate limits, ownership match,
-- pending-state checks, and idempotency protections from accidental removal.
begin;
select plan(17);

select ok(
  has_function_privilege('anon','public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)','EXECUTE'),
  'guest checkout RPC remains available to anonymous customers'
);
select ok(
  has_function_privilege('anon','public.lookup_marketplace_order_payment(text,text)','EXECUTE'),
  'payment lookup remains available to anonymous customers'
);
select ok(
  has_function_privilege('anon','public.submit_marketplace_order_payment_proof(text,text,text,text)','EXECUTE'),
  'payment proof submission remains available to anonymous customers'
);
select ok(
  has_function_privilege('anon','public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)','EXECUTE'),
  'new service order request remains available to anonymous customers'
);
select ok(
  has_function_privilege('anon','public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)','EXECUTE'),
  'legacy MoMo service order request remains available to anonymous customers'
);

select ok(
  (select prosecdef and proconfig @> array['search_path=""']
   from pg_proc where oid='public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)'::regprocedure),
  'seller checkout runs SECURITY DEFINER with an empty search_path'
);
select ok(
  (select prosecdef and proconfig @> array['search_path=pg_catalog']
   from pg_proc where oid='public.lookup_marketplace_order_payment(text,text)'::regprocedure),
  'payment lookup runs SECURITY DEFINER with a fixed pg_catalog search_path'
);
select ok(
  (select prosecdef and proconfig @> array['search_path=pg_catalog']
   from pg_proc where oid='public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure),
  'payment proof runs SECURITY DEFINER with a fixed pg_catalog search_path'
);

select ok(
  position('p_customer_consent is not true' in lower(pg_get_functiondef('public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)'::regprocedure))) > 0,
  'seller checkout enforces explicit customer consent server-side'
);
select ok(
  position('pg_advisory_xact_lock' in lower(pg_get_functiondef('public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)'::regprocedure))) > 0,
  'seller checkout serializes per-email rate-limit checks'
);
select ok(
  position('status = ''active''' in lower(pg_get_functiondef('public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)'::regprocedure))) > 0
  and position('status = ''approved''' in lower(pg_get_functiondef('public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)'::regprocedure))) > 0,
  'seller checkout requires an active product and approved seller'
);

select ok(
  position('p.reference' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0
  and position('customer_email' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0
  and position('v_email' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0,
  'payment lookup checks both the payment reference and customer email'
);
select ok(
  position('pg_advisory_xact_lock' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0
  and position('rate_limited' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0,
  'payment lookup serializes and enforces per-email rate limits'
);
select ok(
  position('for update of p' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0
  and position('v_payment.status <> ''pending''' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'payment proof locks the payment row and only accepts pending payments'
);
select ok(
  position('duplicate_reference' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'payment proof rejects reused transaction references'
);

select ok(
  exists (
    select 1
    from pg_index i
    join pg_class idx on idx.oid = i.indexrelid
    where idx.relname = 'marketplace_order_payments_unique_transaction'
      and i.indrelid = 'public.marketplace_order_payments'::regclass
      and i.indisunique
      and pg_get_indexdef(i.indexrelid) ilike '%lower(transaction_reference)%'
      and pg_get_expr(i.indpred, i.indrelid) ilike '%transaction_reference IS NOT NULL%'
  ),
  'database enforces case-insensitive uniqueness for non-null payment transaction references'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.create_jobs_employer_registration(jsonb,text)',
    'EXECUTE'
  ),
  'Jobs employer registration is not accidentally exposed as a public SECURITY DEFINER RPC'
);

select * from finish();
rollback;
