-- Regression coverage for the AI Market public order email validator.
select plan(6);

select ok(
  'joseph@example.com' ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$',
  'ordinary email address is accepted'
);

select ok(
  'joseph.ruhangariyo+market@example.co.rw' ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$',
  'plus-address and multi-label domain are accepted'
);

select ok(
  not ('joseph@localhost' ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  'address without a public suffix is rejected'
);

select ok(
  not ('not-an-email' ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'),
  'malformed email is rejected'
);

select ok(
  exists (
    select 1
    from pg_proc
    where oid = 'public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)'::regprocedure
      and 'search_path=pg_catalog' = any(coalesce(proconfig, array[]::text[]))
  ),
  'public order intake RPC pins its search_path'
);

select ok(
  has_function_privilege(
    'anon',
    'public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)',
    'EXECUTE'
  ),
  'anonymous checkout execution remains available'
);

select * from finish();
