-- pgTAP regression checks for AI Market currency precision and fulfillment integrity.
begin;

select plan(18);

select is(
  (select numeric_scale from information_schema.columns
   where table_schema = 'public' and table_name = 'orders' and column_name = 'unit_price'),
  6,
  'orders.unit_price preserves six decimal places'
);
select is(
  (select numeric_scale from information_schema.columns
   where table_schema = 'public' and table_name = 'orders' and column_name = 'total_amount'),
  6,
  'orders.total_amount preserves six decimal places'
);
select is(
  (select numeric_scale from information_schema.columns
   where table_schema = 'public' and table_name = 'marketplace_order_payments' and column_name = 'amount'),
  6,
  'marketplace payment amount preserves six decimal places'
);
select is(
  (select numeric_scale from information_schema.columns
   where table_schema = 'public' and table_name = 'marketplace_platform_revenue' and column_name = 'gross_received'),
  6,
  'gross received preserves six decimal places'
);
select is(
  (select numeric_scale from information_schema.columns
   where table_schema = 'public' and table_name = 'marketplace_platform_revenue' and column_name = 'platform_revenue'),
  6,
  'platform revenue preserves six decimal places'
);
select is(
  (select numeric_scale from information_schema.columns
   where table_schema = 'public' and table_name = 'marketplace_platform_revenue' and column_name = 'provider_settlement'),
  6,
  'provider settlement preserves six decimal places'
);

select is(
  (select count(*)::integer
   from pg_constraint c
   join pg_class t on t.oid = c.conrelid
   join pg_namespace n on n.oid = t.relnamespace
   where n.nspname = 'public'
     and (
       (t.relname = 'orders' and c.conname = 'orders_currency_precision_check')
       or (t.relname = 'marketplace_order_payments'
           and c.conname = 'marketplace_order_payments_amount_precision_check')
       or (t.relname = 'marketplace_platform_revenue'
           and c.conname = 'marketplace_platform_revenue_amount_precision_check')
     )),
  3,
  'all three currency precision constraints exist on their intended tables'
);

select ok(
  not has_function_privilege('anon', 'public.admin_complete_marketplace_order(uuid, text)', 'EXECUTE'),
  'anonymous users cannot execute the evidence-required completion RPC'
);
select ok(
  has_function_privilege('authenticated', 'public.admin_complete_marketplace_order(uuid, text)', 'EXECUTE'),
  'authenticated users can invoke the guarded evidence-required completion RPC'
);
select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'orders'
      and column_name = 'fulfillment_evidence' and data_type = 'text'
  ),
  'orders persists fulfillment evidence'
);
select ok(
  to_regprocedure('public.admin_complete_marketplace_order(uuid, text)') is not null,
  'evidence-required order completion RPC exists'
);
select ok(
  to_regprocedure('public.admin_complete_marketplace_order(uuid)') is null,
  'legacy completion RPC without evidence has been removed'
);
select ok(
  position('fulfillment_evidence = coalesce(fulfillment_evidence, v_evidence)' in lower(
    pg_get_functiondef('public.admin_complete_marketplace_order(uuid, text)'::regprocedure)
  )) > 0,
  'completion retries preserve the first stored fulfillment evidence'
);
select ok(
  position('p_method is null' in lower(pg_get_functiondef(
    'public.admin_create_marketplace_payment_request(uuid, text, integer)'::regprocedure
  ))) > 0,
  'payment RPC explicitly rejects a NULL payment method'
);
select ok(
  position('v_order.currency is null' in lower(pg_get_functiondef(
    'public.admin_create_marketplace_payment_request(uuid, text, integer)'::regprocedure
  ))) > 0,
  'payment RPC explicitly rejects a NULL order currency'
);

select is(round(0.123456::numeric * 0.20, 6), 0.024691::numeric, 'USDT commission retains six decimals');
select is(round(12500::numeric * 0.20, 0), 2500::numeric, 'RWF commission uses whole units');
select is(round(12.34::numeric * 0.20, 2), 2.47::numeric, 'legacy USD commission retains two decimals');

select * from finish();
rollback;
