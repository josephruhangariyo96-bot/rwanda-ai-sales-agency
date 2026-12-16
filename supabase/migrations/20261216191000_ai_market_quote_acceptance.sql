-- AI Market: explicit quotation, customer acceptance, and expiry.
-- This migration is review-only until merged and deliberately NOT applied to production.

alter table public.orders
  add column if not exists quote_status text not null default 'not_quoted',
  add column if not exists quoted_at timestamptz,
  add column if not exists quote_expires_at timestamptz,
  add column if not exists quote_note text;

alter table public.orders
  drop constraint if exists orders_quote_status_check;
alter table public.orders
  add constraint orders_quote_status_check
  check (quote_status in ('not_quoted', 'sent', 'accepted', 'rejected', 'expired'));

create or replace function public.admin_set_marketplace_order_quote(
  p_order_id uuid,
  p_unit_price numeric,
  p_quote_note text default null,
  p_expires_at timestamptz default (now() + interval '7 days')
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_currency text;
  v_total numeric(20,6);
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_unit_price is null or p_unit_price <= 0 or p_unit_price > 1000000000000 then
    raise exception 'Enter a valid positive unit price.' using errcode = '22023';
  end if;
  if p_expires_at is null or p_expires_at <= now()
     or p_expires_at > now() + interval '30 days' then
    raise exception 'Quote expiry must be within the next 30 days.' using errcode = '22023';
  end if;
  if length(coalesce(p_quote_note, '')) > 1000 then
    raise exception 'Quote note is too long.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order cannot be quoted.' using errcode = '22023';
  end if;
  if v_order.quantity is null or v_order.quantity < 1 or v_order.quantity > 20 then
    raise exception 'Order quantity is invalid.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id
  ) then
    raise exception 'A quotation cannot be changed after a payment request has been created.' using errcode = '22023';
  end if;

  v_currency := case
    when v_order.preferred_payment_method = 'momo' then 'RWF'
    when v_order.preferred_payment_method = 'crypto' then 'USDT'
    else null
  end;
  if v_currency is null then
    raise exception 'Unsupported customer payment preference.' using errcode = '22023';
  end if;

  v_total := round(p_unit_price * v_order.quantity, 6);
  update public.orders
  set unit_price = p_unit_price,
      total_amount = v_total,
      currency = v_currency,
      quote_status = 'sent',
      quoted_at = now(),
      quote_expires_at = p_expires_at,
      quote_note = nullif(btrim(coalesce(p_quote_note, '')), '')
  where id = p_order_id;

  return jsonb_build_object(
    'ok', true,
    'order_number', v_order.order_number,
    'unit_price', p_unit_price,
    'quantity', v_order.quantity,
    'total_amount', v_total,
    'currency', v_currency,
    'quote_status', 'sent',
    'quote_expires_at', p_expires_at
  );
end;
$function$;

create or replace function public.lookup_marketplace_order_quote(
  p_order_number text,
  p_customer_email text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order
  from public.orders
  where order_number = upper(btrim(coalesce(p_order_number, '')))
    and lower(customer_email) = lower(btrim(coalesce(p_customer_email, '')));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_order.quote_status = 'sent'
     and v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    update public.orders
    set quote_status = 'expired'
    where id = v_order.id and quote_status = 'sent';
    v_order.quote_status := 'expired';
  end if;

  return jsonb_build_object(
    'ok', true,
    'order_number', v_order.order_number,
    'service', v_order.service,
    'quantity', v_order.quantity,
    'unit_price', case when v_order.quote_status in ('sent', 'accepted') then v_order.unit_price else null end,
    'total_amount', case when v_order.quote_status in ('sent', 'accepted') then v_order.total_amount else null end,
    'currency', v_order.currency,
    'quote_status', v_order.quote_status,
    'quoted_at', v_order.quoted_at,
    'quote_expires_at', v_order.quote_expires_at,
    'quote_note', case when v_order.quote_status in ('sent', 'accepted') then v_order.quote_note else null end
  );
end;
$function$;

create or replace function public.respond_to_marketplace_order_quote(
  p_order_number text,
  p_customer_email text,
  p_decision text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_next_status text;
begin
  if lower(btrim(coalesce(p_decision, ''))) not in ('accepted', 'rejected') then
    raise exception 'Choose accept or reject.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where order_number = upper(btrim(coalesce(p_order_number, '')))
    and lower(customer_email) = lower(btrim(coalesce(p_customer_email, '')))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_order.quote_status <> 'sent' then
    raise exception 'There is no active quotation awaiting your response.' using errcode = '22023';
  end if;
  if v_order.quote_expires_at is null or v_order.quote_expires_at <= now() then
    update public.orders set quote_status = 'expired' where id = v_order.id;
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  v_next_status := lower(btrim(p_decision));
  update public.orders
  set quote_status = v_next_status
  where id = v_order.id;

  return jsonb_build_object('ok', true, 'quote_status', v_next_status);
end;
$function$;

-- Payment requests must not be created until the customer has accepted a live quote.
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

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;
  if v_order.quote_status <> 'accepted' then
    raise exception 'Customer must accept the quotation before payment.' using errcode = '22023';
  end if;
  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;
  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id and status in ('pending', 'submitted')
  ) then
    raise exception 'An open payment request already exists for this order.';
  end if;

  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  ) values (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  ) returning * into v_payment;

  return jsonb_build_object(
    'ok', true, 'reference', v_payment.reference,
    'amount', v_payment.amount, 'currency', v_payment.currency,
    'platform_fee_percent', 20
  );
end;
$function$;

revoke all on function public.admin_set_marketplace_order_quote(uuid,numeric,text,timestamptz) from public, anon;
grant execute on function public.admin_set_marketplace_order_quote(uuid,numeric,text,timestamptz) to authenticated;
revoke all on function public.lookup_marketplace_order_quote(text,text) from public;
grant execute on function public.lookup_marketplace_order_quote(text,text) to anon, authenticated;
revoke all on function public.respond_to_marketplace_order_quote(text,text,text) from public;
grant execute on function public.respond_to_marketplace_order_quote(text,text,text) to anon, authenticated;
revoke all on function public.admin_create_marketplace_payment_request(uuid,text,integer) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid,text,integer) to authenticated;
