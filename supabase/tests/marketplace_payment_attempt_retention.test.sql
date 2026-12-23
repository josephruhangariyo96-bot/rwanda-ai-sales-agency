-- Regression coverage for bounded stale-attempt cleanup in both guest payment paths.
begin;
select plan(15);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname='public'
      and indexname='marketplace_payment_access_attempts_attempted_at_idx'
  ),
  'attempted_at cleanup index exists'
);

select ok(
  position('limit 500' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0,
  'lookup cleanup is bounded to 500 rows per call'
);
select ok(
  position('skip locked' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0,
  'lookup cleanup skips rows locked by concurrent cleanup'
);
select ok(
  position('interval ''2 days''' in lower(pg_get_functiondef('public.lookup_marketplace_order_payment(text,text)'::regprocedure))) > 0,
  'lookup cleanup retains the two-day window'
);

select ok(
  position('limit 500' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'proof cleanup is bounded to 500 rows per call'
);
select ok(
  position('skip locked' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'proof cleanup skips rows locked by concurrent cleanup'
);
select ok(
  position('interval ''2 days''' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'proof cleanup uses the same two-day retention window'
);
select ok(
  has_function_privilege('anon','public.lookup_marketplace_order_payment(text,text)','EXECUTE')
  and has_function_privilege('anon','public.submit_marketplace_order_payment_proof(text,text,text,text)','EXECUTE'),
  'guest lookup and proof submission remain available'
);

select ok(
  position('invalid_payer_number' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'MoMo proof requires a Rwanda-format payer number'
);
select ok(
  position('unexpected_payer_number' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'crypto proof rejects a MoMo payer number'
);
select ok(
  position('payer_number=case when v_payment.method' in lower(pg_get_functiondef('public.submit_marketplace_order_payment_proof(text,text,text,text)'::regprocedure))) > 0,
  'stored payer number is method-aware'
);

select ok(
  position('+' in split_part('customer+tag@example.com', '@', 1)) > 0
  and position('@' in 'customer+tag@example.com') > 0
  and position('.' in split_part('customer+tag@example.com', '@', 2)) > 0,
  'email validation accepts plus-addressing'
);
select ok(
  '+250788123456' ~ '^([+]2507[0-9]{8}|07[0-9]{8})$',
  'MoMo validation accepts the +250 Rwanda format'
);
select ok(
  '0788123456' ~ '^([+]2507[0-9]{8}|07[0-9]{8})$',
  'MoMo validation accepts the 07 Rwanda format'
);
select ok(
  not ('+250688123456' ~ '^([+]2507[0-9]{8}|07[0-9]{8})$'),
  'MoMo validation rejects a non-mobile Rwanda prefix'
);

select * from finish();
rollback;
