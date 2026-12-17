-- pgTAP regression checks for the legacy seven-argument AI Market order RPC.
-- Run after the full migration chain in a disposable Supabase database.
select plan(12);

select ok(
  to_regprocedure('public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)') is not null,
  'legacy seven-argument RPC exists'
);

select ok(
  to_regprocedure('public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)') is not null,
  'new payment-choice RPC exists'
);

select ok(
  has_function_privilege('anon','public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)','EXECUTE')
  and has_function_privilege('authenticated','public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)','EXECUTE'),
  'legacy RPC remains executable by guest and signed-in callers'
);

select ok(
  has_function_privilege('anon','public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)','EXECUTE')
  and has_function_privilege('authenticated','public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)','EXECUTE'),
  'new payment-choice RPC remains executable by guest and signed-in callers'
);

select ok(
  (select pronargdefaults = 1
     from pg_proc
    where oid = 'public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)'::regprocedure),
  'legacy RPC preserves its default quantity argument'
);

select lives_ok(
  'create temporary table rpc_compat_test_orders (scenario text primary key, order_number text not null)',
  'create temporary order reference table for isolated regression checks'
);

select lives_ok(
  $sql$
    insert into rpc_compat_test_orders
    select 'legacy_explicit', order_number
      from public.submit_marketplace_order_request(
        'Regression Customer',
        'legacy-explicit@tests.invalid',
        null,
        'Business website or landing page',
        'Please build a small business website.',
        true,
        2::integer
      )
  $sql$,
  'legacy explicit-quantity call executes'
);

select lives_ok(
  $sql$
    insert into rpc_compat_test_orders
    select 'legacy_default', order_number
      from public.submit_marketplace_order_request(
        'Regression Customer',
        'legacy-default@tests.invalid',
        null,
        'AI-assisted content package',
        'Please prepare a small content package.',
        true
      )
  $sql$,
  'legacy default-quantity call executes'
);

select lives_ok(
  $sql$
    insert into rpc_compat_test_orders
    select 'new_crypto', order_number
      from public.submit_marketplace_order_request(
        'Regression Customer',
        'new-crypto@tests.invalid',
        null,
        'WhatsApp Business workflow planning',
        'Please plan an automated WhatsApp workflow.',
        true,
        'crypto'::text
      )
  $sql$,
  'new payment-choice overload executes'
);

select ok(
  exists (
    select 1
      from public.orders o
      join rpc_compat_test_orders t on t.order_number = o.order_number
     where t.scenario = 'legacy_explicit'
       and o.quantity = 2
       and o.preferred_payment_method = 'momo'
       and o.currency = 'RWF'
  ),
  'legacy explicit-quantity call creates a MoMo/RWF order'
);

select ok(
  exists (
    select 1
      from public.orders o
      join rpc_compat_test_orders t on t.order_number = o.order_number
     where t.scenario = 'legacy_default'
       and o.quantity = 1
       and o.preferred_payment_method = 'momo'
       and o.currency = 'RWF'
  ),
  'legacy default-quantity call creates a MoMo/RWF order'
);

select ok(
  exists (
    select 1
      from public.orders o
      join rpc_compat_test_orders t on t.order_number = o.order_number
     where t.scenario = 'new_crypto'
       and o.quantity = 1
       and o.preferred_payment_method = 'crypto'
       and o.currency = 'USDT'
  ),
  'new payment-choice overload preserves the USDT settlement currency'
);

select * from finish();
