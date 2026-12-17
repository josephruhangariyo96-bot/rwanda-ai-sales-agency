-- pgTAP regression checks for the legacy seven-argument AI Market order RPC.
-- Run after the full migration chain in a disposable Supabase database.
begin;
select plan(8);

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

select ok(
  (with created as materialized (
     select order_number
       from public.submit_marketplace_order_request(
         'Regression Customer',
         'legacy-explicit-' || gen_random_uuid()::text || '@example.invalid',
         null,
         'Business website or landing page',
         'Please build a small business website.',
         true,
         2::integer
       )
   )
   select exists (
     select 1
       from public.orders o
       join created c on c.order_number = o.order_number
      where o.quantity = 2
        and o.preferred_payment_method = 'momo'
        and o.currency = 'RWF'
   )),
  'legacy explicit-quantity call creates a MoMo/RWF order'
);

select ok(
  (with created as materialized (
     select order_number
       from public.submit_marketplace_order_request(
         'Regression Customer',
         'legacy-default-' || gen_random_uuid()::text || '@example.invalid',
         null,
         'AI-assisted content package',
         'Please prepare a small content package.',
         true
       )
   )
   select exists (
     select 1
       from public.orders o
       join created c on c.order_number = o.order_number
      where o.quantity = 1
        and o.preferred_payment_method = 'momo'
        and o.currency = 'RWF'
   )),
  'legacy default-quantity call creates a MoMo/RWF order'
);

select ok(
  (with created as materialized (
     select order_number
       from public.submit_marketplace_order_request(
         'Regression Customer',
         'new-crypto-' || gen_random_uuid()::text || '@example.invalid',
         null,
         'WhatsApp Business workflow planning',
         'Please plan an automated WhatsApp workflow.',
         true,
         'crypto'::text
       )
   )
   select exists (
     select 1
       from public.orders o
       join created c on c.order_number = o.order_number
      where o.quantity = 1
        and o.preferred_payment_method = 'crypto'
        and o.currency = 'USDT'
   )),
  'new payment-choice overload preserves the USDT settlement currency'
);

select * from finish();
rollback;
