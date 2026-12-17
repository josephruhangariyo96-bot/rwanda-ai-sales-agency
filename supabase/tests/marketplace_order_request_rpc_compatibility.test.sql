-- Regression test for the legacy seven-argument AI Market order RPC.
-- Run only against a disposable database after applying all migrations.
-- All inserted orders and settings changes are rolled back.

begin;

do $test$
declare
  v_legacy_oid oid;
  v_new_oid oid;
  v_order_number text;
  v_email text;
begin
  v_legacy_oid := to_regprocedure(
    'public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)'
  );
  v_new_oid := to_regprocedure(
    'public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)'
  );

  if v_legacy_oid is null or v_new_oid is null then
    raise exception 'Both legacy seven-argument and new eight-argument RPC signatures must exist.';
  end if;

  if not has_function_privilege('anon', v_legacy_oid, 'EXECUTE')
     or not has_function_privilege('authenticated', v_legacy_oid, 'EXECUTE') then
    raise exception 'Legacy RPC must remain executable by anon and authenticated.';
  end if;

  if (select pronargdefaults from pg_proc where oid = v_legacy_oid) <> 1 then
    raise exception 'Legacy RPC must preserve its default quantity argument.';
  end if;

  v_email := 'legacy-explicit-' || gen_random_uuid()::text || '@example.invalid';
  select order_number into v_order_number
    from public.submit_marketplace_order_request(
      'Regression Customer', v_email, null,
      'Business website or landing page',
      'Please build a small business website.', true, 2::integer
    );

  if v_order_number is null or not exists (
    select 1 from public.orders
     where order_number = v_order_number
       and quantity = 2
       and preferred_payment_method = 'momo'
       and currency = 'RWF'
  ) then
    raise exception 'Legacy explicit-quantity call did not create the expected MoMo order.';
  end if;

  v_email := 'legacy-default-' || gen_random_uuid()::text || '@example.invalid';
  select order_number into v_order_number
    from public.submit_marketplace_order_request(
      'Regression Customer', v_email, null,
      'AI-assisted content package',
      'Please prepare a small content package.', true
    );

  if v_order_number is null or not exists (
    select 1 from public.orders
     where order_number = v_order_number
       and quantity = 1
       and preferred_payment_method = 'momo'
       and currency = 'RWF'
  ) then
    raise exception 'Legacy default-quantity call did not create the expected MoMo order.';
  end if;

  v_email := 'new-overload-' || gen_random_uuid()::text || '@example.invalid';
  select order_number into v_order_number
    from public.submit_marketplace_order_request(
      'Regression Customer', v_email, null,
      'AI customer-support assistant',
      'Please configure customer support automation.', true, 'momo'::text
    );

  if v_order_number is null or not exists (
    select 1 from public.orders
     where order_number = v_order_number
       and quantity = 1
       and preferred_payment_method = 'momo'
       and currency = 'RWF'
  ) then
    raise exception 'New payment-choice overload did not create the expected MoMo order.';
  end if;
end;
$test$;

rollback;
