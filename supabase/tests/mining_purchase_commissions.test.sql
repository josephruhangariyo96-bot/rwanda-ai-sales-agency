begin;

select plan(10);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.crypto_mining_contracts'::regclass
      and conname = 'crypto_mining_contracts_platform_fee_bps_check'
      and pg_get_constraintdef(oid) ilike '%0%'
      and pg_get_constraintdef(oid) ilike '%2000%'
  ),
  'new contract offers may use zero fee while legacy snapshots remain valid'
);

select is(
  (select column_default from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_contracts'
     and column_name='platform_fee_bps'),
  '0',
  'new mining contract offers default to zero purchase fee'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.crypto_mining_purchase_requests'::regclass
      and conname = 'crypto_mining_purchase_requests_platform_fee_bps_snapshot_check'
      and pg_get_constraintdef(oid) ilike '%0%'
      and pg_get_constraintdef(oid) ilike '%2000%'
  ),
  'new purchase requests may snapshot zero fee without rewriting historical snapshots'
);

select is(
  (select column_default from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_purchase_requests'
     and column_name='platform_fee_bps_snapshot'),
  '0',
  'new mining purchase requests default to zero fee'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.crypto_mining_platform_revenue'::regclass
      and conname = 'crypto_mining_platform_revenue_platform_fee_bps_check'
      and pg_get_constraintdef(oid) ilike '%0%'
      and pg_get_constraintdef(oid) ilike '%2000%'
  ),
  'legacy revenue evidence remains compatible with zero-fee records'
);

select ok(
  not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.payment_requests'::regclass
      and tgname = 'payment_request_capture_owner_commission'
      and not tgisinternal
  ),
  'membership purchase verification no longer creates owner commission'
);

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.payment_requests'::regclass
      and tgname = 'payment_request_activate_monthly_membership'
      and not tgisinternal
  ),
  'verified membership payment still activates membership access'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.capture_verified_membership_owner_commission()',
    'EXECUTE'
  )
  and not has_function_privilege(
    'authenticated',
    'public.capture_verified_membership_owner_commission()',
    'EXECUTE'
  ),
  'retired membership commission trigger function is not callable by API roles'
);


select ok(
  position('crypto_mining_payment_audit' in pg_get_functiondef(
    'public.audit_crypto_mining_payment_review()'::regprocedure
  )) > 0,
  'admin mining payment review continues to write its audit trail'
);

select ok(
  position('insert into public.crypto_mining_platform_revenue' in lower(pg_get_functiondef(
    'public.audit_crypto_mining_payment_review()'::regprocedure
  ))) = 0
  and position('request_fee_bps is distinct from 2000' in lower(pg_get_functiondef(
    'public.audit_crypto_mining_payment_review()'::regprocedure
  ))) = 0,
  'verified contract purchase payments do not create or enforce a 20 percent platform fee'
);

select * from finish();
rollback;
