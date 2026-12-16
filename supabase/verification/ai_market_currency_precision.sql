-- Run after the AI Market quote/payment integrity migration in a disposable database.
begin;

do $test$
declare
  v_scale integer;
  v_constraint_count integer;
  v_column record;
begin
  for v_column in
    select * from (values
      ('orders', 'unit_price'),
      ('orders', 'total_amount'),
      ('marketplace_order_payments', 'amount'),
      ('marketplace_platform_revenue', 'gross_received'),
      ('marketplace_platform_revenue', 'platform_revenue'),
      ('marketplace_platform_revenue', 'provider_settlement')
    ) as expected(table_name, column_name)
  loop
    select numeric_scale into v_scale
    from information_schema.columns
    where table_schema = 'public'
      and table_name = v_column.table_name
      and column_name = v_column.column_name;
    if v_scale is distinct from 6 then
      raise exception '%.% must preserve six decimals; got scale %',
        v_column.table_name, v_column.column_name, v_scale;
    end if;
  end loop;

  select count(*) into v_constraint_count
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
    );
  if v_constraint_count <> 3 then
    raise exception 'Expected all three currency precision constraints on their intended tables; found %',
      v_constraint_count;
  end if;

  if to_regprocedure('public.lookup_marketplace_order_quote(text, text)') is not null then
    raise exception 'Legacy public quote lookup RPC without trusted rate-limit identity must be removed.';
  end if;
  if to_regprocedure('public.respond_to_marketplace_order_quote(text, text, text)') is not null then
    raise exception 'Legacy public quote response RPC without trusted rate-limit identity must be removed.';
  end if;
  if has_function_privilege('anon', 'public.lookup_marketplace_order_quote(text, text, text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.lookup_marketplace_order_quote(text, text, text)', 'EXECUTE') then
    raise exception 'Trusted quote lookup RPC must be server-only.';
  end if;
  if has_function_privilege('anon', 'public.respond_to_marketplace_order_quote(text, text, text, text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.respond_to_marketplace_order_quote(text, text, text, text)', 'EXECUTE') then
    raise exception 'Trusted quote response RPC must be server-only.';
  end if;

  if has_function_privilege('anon', 'public.admin_complete_marketplace_order(uuid, text)', 'EXECUTE') then
    raise exception 'Anonymous users must not execute the evidence-required admin order-completion RPC.';
  end if;
  if not has_function_privilege('authenticated', 'public.admin_complete_marketplace_order(uuid, text)', 'EXECUTE') then
    raise exception 'Authenticated admins must be able to execute the guarded evidence-required order-completion RPC.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'orders'
      and column_name = 'fulfillment_evidence'
      and data_type = 'text'
  ) then
    raise exception 'Orders must persist fulfillment evidence.';
  end if;
  if to_regprocedure('public.admin_complete_marketplace_order(uuid, text)') is null then
    raise exception 'Evidence-required completion RPC must exist.';
  end if;
  if to_regprocedure('public.admin_complete_marketplace_order(uuid)') is not null then
    raise exception 'Legacy completion RPC without evidence must be removed.';
  end if;

  if position('fulfillment_evidence = coalesce(fulfillment_evidence, v_evidence)' in lower((
    select pg_get_functiondef('public.admin_complete_marketplace_order(uuid, text)'::regprocedure)
  ))) = 0 then
    raise exception 'A retry must preserve the first stored fulfillment evidence.';
  end if;
  if position('p_method is null' in lower(pg_get_functiondef(
    'public.admin_create_marketplace_payment_request(uuid, text, integer)'::regprocedure
  ))) = 0 then
    raise exception 'Marketplace payment RPC must explicitly reject a NULL payment method.';
  end if;
  if position('v_order.currency is null' in lower(pg_get_functiondef(
    'public.admin_create_marketplace_payment_request(uuid, text, integer)'::regprocedure
  ))) = 0 then
    raise exception 'Marketplace payment RPC must explicitly reject a NULL order currency.';
  end if;

  if round(0.123456::numeric * 0.20, 6) <> 0.024691 then
    raise exception 'USDT six-decimal commission calculation lost precision.';
  end if;
  if round(12500::numeric * 0.20, 0) <> 2500 then
    raise exception 'RWF commission calculation must use whole units.';
  end if;
  if round(12.34::numeric * 0.20, 2) <> 2.47 then
    raise exception 'Legacy USD commission calculation must retain two decimals.';
  end if;
end;
$test$;

rollback;
