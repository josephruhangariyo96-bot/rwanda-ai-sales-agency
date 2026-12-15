-- Run after the AI Market quote/payment integrity migration in a disposable database.
begin;

do $test$
declare
  v_scale integer;
  v_constraint_count integer;
begin
  select numeric_scale into v_scale
  from information_schema.columns
  where table_schema = 'public' and table_name = 'orders' and column_name = 'unit_price';
  if v_scale is distinct from 6 then
    raise exception 'orders.unit_price must preserve six decimals; got scale %', v_scale;
  end if;

  select numeric_scale into v_scale
  from information_schema.columns
  where table_schema = 'public' and table_name = 'orders' and column_name = 'total_amount';
  if v_scale is distinct from 6 then
    raise exception 'orders.total_amount must preserve six decimals; got scale %', v_scale;
  end if;

  select numeric_scale into v_scale
  from information_schema.columns
  where table_schema = 'public' and table_name = 'marketplace_order_payments' and column_name = 'amount';
  if v_scale is distinct from 6 then
    raise exception 'marketplace_order_payments.amount must preserve six decimals; got scale %', v_scale;
  end if;

  select count(*) into v_constraint_count
  from pg_constraint
  where conname in (
    'orders_currency_precision_check',
    'marketplace_order_payments_amount_precision_check',
    'marketplace_platform_revenue_amount_precision_check'
  );
  if v_constraint_count <> 3 then
    raise exception 'Expected all three currency precision constraints; found %', v_constraint_count;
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
