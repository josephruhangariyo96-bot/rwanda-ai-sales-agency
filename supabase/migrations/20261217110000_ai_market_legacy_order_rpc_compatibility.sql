-- Keep the pre-payment-choice AI Market RPC callable by older mobile and web clients.
-- Legacy callers default to MTN MoMo; new clients use the payment-choice overload.

create or replace function public.submit_marketplace_order_request(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_service text,
  p_description text,
  p_consent boolean,
  p_quantity integer default 1
)
returns table(order_number text)
language sql
security definer
set search_path to 'pg_catalog'
as $function$
  select *
    from public.submit_marketplace_order_request(
      p_customer_name,
      p_customer_email,
      p_customer_phone,
      p_service,
      p_description,
      p_consent,
      'momo',
      p_quantity
    );
$function$;

revoke all on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer) from public;
grant execute on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer) to anon, authenticated;
