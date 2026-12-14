-- Capture the customer's preferred supported payment rail on AI Market requests.
-- This phase supports only MTN MoMo (RWF) and USDT TRC20 (USDT).
-- Airtel and card gateways remain inactive until separately approved and integrated.
-- Keep settlement currency distinct: a USDT payment is recorded as USDT, never USD.

alter table public.marketplace_order_payments
  drop constraint if exists marketplace_order_payments_currency_check;
alter table public.marketplace_order_payments
  add constraint marketplace_order_payments_currency_check
  check (currency in ('USD', 'RWF', 'USDT'));

alter table public.marketplace_platform_revenue
  drop constraint if exists marketplace_platform_revenue_currency_check;
alter table public.marketplace_platform_revenue
  add constraint marketplace_platform_revenue_currency_check
  check (currency in ('USD', 'RWF', 'USDT'));

alter table public.orders
  add column if not exists preferred_payment_method text not null default 'momo';

alter table public.orders
  drop constraint if exists orders_preferred_payment_method_check;

alter table public.orders
  add constraint orders_preferred_payment_method_check
  check (preferred_payment_method in ('momo', 'crypto'));

drop function if exists public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer);

create or replace function public.submit_marketplace_order_request(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_service text,
  p_description text,
  p_consent boolean,
  p_payment_method text,
  p_quantity integer default 1
)
returns table(order_number text)
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_email text := lower(btrim(coalesce(p_customer_email, '')));
  v_phone text := nullif(btrim(coalesce(p_customer_phone, '')), '');
  v_service text := btrim(coalesce(p_service, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_payment_method text := lower(btrim(coalesce(p_payment_method, '')));
  v_crypto_enabled boolean := false;
  v_crypto_wallet text := '';
  v_order_number text;
begin
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'Please enter a valid customer name.';
  end if;
  if length(v_email) > 254 or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if v_phone is not null and length(v_phone) > 30 then
    raise exception 'Phone number is too long.';
  end if;
  if length(v_service) < 2 or length(v_service) > 120 then
    raise exception 'Please select or enter a valid service.';
  end if;
  if length(v_description) < 10 or length(v_description) > 2000 then
    raise exception 'Please describe your request (10 to 2000 characters).';
  end if;
  if p_consent is not true then
    raise exception 'Consent is required to submit an order request.';
  end if;
  if v_payment_method not in ('momo', 'crypto') then
    raise exception 'Choose MTN MoMo or USDT TRC20 as your preferred payment method.';
  end if;
  if v_payment_method = 'crypto' then
    select coalesce(crypto_enabled, false), coalesce(crypto_wallet_address, '')
      into v_crypto_enabled, v_crypto_wallet
    from public.site_settings
    where id = 1;
    if not coalesce(v_crypto_enabled, false)
       or coalesce(v_crypto_wallet, '') !~ '^T[1-9A-HJ-NP-Za-km-z]{33}
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Quantity must be between 1 and 20.';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_email));
  if (
    select count(*)
    from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many requests. Please try again later.';
  end if;

  v_order_number := 'RAS-REQ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_service, v_description, p_quantity, 0, 0,
    case when v_payment_method = 'momo' then 'RWF' else 'USDT' end,
    'pending', auth.uid(), now(), v_payment_method
  );

  return query select v_order_number;
end;
$function$;

revoke all on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer) from public;
grant execute on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer) to anon, authenticated;

-- Keep the admin payment-request RPC aligned with the customer's selected rail.
-- USDT is a settlement asset, not USD; enforce the order's saved preference server-side.
create or replace function public.admin_create_marketplace_payment_request(
  p_order_id uuid,
  p_method text,
  p_platform_fee_bps integer
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_ref text;
  v_payment public.marketplace_order_payments%rowtype;
  v_crypto_enabled boolean := false;
  v_crypto_wallet text := '';
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_method not in ('momo', 'crypto') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;

  if p_method = 'crypto' then
    select coalesce(crypto_enabled, false), coalesce(crypto_wallet_address, '')
      into v_crypto_enabled, v_crypto_wallet
    from public.site_settings
    where id = 1;
    if not coalesce(v_crypto_enabled, false)
       or coalesce(v_crypto_wallet, '') !~ '^T[1-9A-HJ-NP-Za-km-z]{33}

  if p_platform_fee_bps is distinct from 2000 then
    raise exception 'Only the configured fixed commission is supported.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found
     or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;

  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;

  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where order_id = p_order_id
      and status in ('pending', 'submitted')
  ) then
    raise exception 'An open payment request already exists for this order.';
  end if;

  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  )
  values (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  )
  returning * into v_payment;

  return jsonb_build_object(
    'ok', true,
    'reference', v_payment.reference,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'platform_fee_percent', 20
  );
end;
$function$;
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Quantity must be between 1 and 20.';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_email));
  if (
    select count(*)
    from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many requests. Please try again later.';
  end if;

  v_order_number := 'RAS-REQ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_service, v_description, p_quantity, 0, 0,
    case when v_payment_method = 'momo' then 'RWF' else 'USDT' end,
    'pending', auth.uid(), now(), v_payment_method
  );

  return query select v_order_number;
end;
$function$;

revoke all on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer) from public;
grant execute on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer) to anon, authenticated;

-- Keep the admin payment-request RPC aligned with the customer's selected rail.
-- USDT is a settlement asset, not USD; enforce the order's saved preference server-side.
create or replace function public.admin_create_marketplace_payment_request(
  p_order_id uuid,
  p_method text,
  p_platform_fee_bps integer
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_ref text;
  v_payment public.marketplace_order_payments%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_method not in ('momo', 'crypto') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;

  if p_platform_fee_bps is distinct from 2000 then
    raise exception 'Only the configured fixed commission is supported.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found
     or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;

  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;

  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where order_id = p_order_id
      and status in ('pending', 'submitted')
  ) then
    raise exception 'An open payment request already exists for this order.';
  end if;

  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  )
  values (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  )
  returning * into v_payment;

  return jsonb_build_object(
    'ok', true,
    'reference', v_payment.reference,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'platform_fee_percent', 20
  );
end;
$function$;
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  if p_platform_fee_bps is distinct from 2000 then
    raise exception 'Only the configured fixed commission is supported.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found
     or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;

  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;

  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where order_id = p_order_id
      and status in ('pending', 'submitted')
  ) then
    raise exception 'An open payment request already exists for this order.';
  end if;

  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  )
  values (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  )
  returning * into v_payment;

  return jsonb_build_object(
    'ok', true,
    'reference', v_payment.reference,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'platform_fee_percent', 20
  );
end;
$function$;
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Quantity must be between 1 and 20.';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_email));
  if (
    select count(*)
    from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many requests. Please try again later.';
  end if;

  v_order_number := 'RAS-REQ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_service, v_description, p_quantity, 0, 0,
    case when v_payment_method = 'momo' then 'RWF' else 'USDT' end,
    'pending', auth.uid(), now(), v_payment_method
  );

  return query select v_order_number;
end;
$function$;

revoke all on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer) from public;
grant execute on function public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer) to anon, authenticated;

-- Keep the admin payment-request RPC aligned with the customer's selected rail.
-- USDT is a settlement asset, not USD; enforce the order's saved preference server-side.
create or replace function public.admin_create_marketplace_payment_request(
  p_order_id uuid,
  p_method text,
  p_platform_fee_bps integer
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_ref text;
  v_payment public.marketplace_order_payments%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_method not in ('momo', 'crypto') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;

  if p_platform_fee_bps is distinct from 2000 then
    raise exception 'Only the configured fixed commission is supported.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found
     or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;

  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;

  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where order_id = p_order_id
      and status in ('pending', 'submitted')
  ) then
    raise exception 'An open payment request already exists for this order.';
  end if;

  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  )
  values (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  )
  returning * into v_payment;

  return jsonb_build_object(
    'ok', true,
    'reference', v_payment.reference,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'platform_fee_percent', 20
  );
end;
$function$;
