-- Regression coverage for the AI Market public order email validator.
do $$
declare
  v_pattern constant text := '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$';
  v_function_config text[];
begin
  if 'joseph@example.com' !~* v_pattern then
    raise exception 'Regression: ordinary email address was rejected';
  end if;
  if 'joseph.ruhangariyo+market@example.co.rw' !~* v_pattern then
    raise exception 'Regression: valid plus-address or multi-label domain was rejected';
  end if;
  if 'joseph@localhost' ~* v_pattern then
    raise exception 'Regression: address without a public suffix was accepted';
  end if;
  if 'not-an-email' ~* v_pattern then
    raise exception 'Regression: malformed address was accepted';
  end if;

  select proconfig into v_function_config
  from pg_proc
  where oid = 'public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)'::regprocedure;

  if v_function_config is null or not ('search_path=pg_catalog' = any(v_function_config)) then
    raise exception 'Regression: order intake RPC must keep its pinned search_path';
  end if;

  if has_function_privilege('anon', 'public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)', 'EXECUTE') is not true then
    raise exception 'Regression: anonymous checkout execution was unintentionally removed';
  end if;
end;
$$;
