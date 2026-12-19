begin;

select plan(4);

select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.marketplace_seller_settlements'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) = 'UNIQUE (payment_id, seller_id)'
  ),
  'seller settlement idempotency key is payment and seller'
);

select ok(
  position('on conflict (payment_id, seller_id)' in
    lower(pg_get_functiondef(
      'public.create_marketplace_seller_settlement_after_platform_revenue()'::regprocedure
    ))) > 0,
  'settlement trigger uses the matching unique conflict target'
);

select ok(
  position('on conflict (payment_id)' in
    lower(pg_get_functiondef(
      'public.create_marketplace_seller_settlement_after_platform_revenue()'::regprocedure
    ))) = 0,
  'settlement trigger no longer uses the invalid payment-only conflict target'
);

select ok(
  exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.marketplace_platform_revenue'::regclass
      and tgname = 'marketplace_seller_settlement_after_platform_revenue'
      and not tgisinternal
  ),
  'verified marketplace platform revenue still invokes seller settlement creation'
);

select * from finish();
rollback;
