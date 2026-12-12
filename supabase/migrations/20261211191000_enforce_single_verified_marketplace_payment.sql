-- Serialize marketplace payment creation and verification per order.
-- An order may have at most one verified payment, even when two submitted
-- payment rows are reviewed concurrently.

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

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found
     or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;

  if v_order.preferred_payment_method is distinct from p_method then
    raise exception 'Payment method must match the customer selected method.'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where order_id = p_order_id
      and status = 'verified'
  ) then
    raise exception 'This order already has a verified payment.';
  end if;

  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT orders must use USDT.'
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

create or replace function public.admin_update_marketplace_order_payment(
  p_payment_id uuid,
  p_status text,
  p_admin_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order_id uuid;
  v_order public.orders%rowtype;
  v_payment public.marketplace_order_payments%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payment status.' using errcode = '22023';
  end if;

  -- Read the order identifier first, then take locks in the same order as
  -- payment-request creation: order row before payment row.
  select order_id
  into v_order_id
  from public.marketplace_order_payments
  where id = p_payment_id;

  if not found then
    raise exception 'Payment was not found.';
  end if;

  select *
  into v_order
  from public.orders
  where id = v_order_id
  for update;

  if not found then
    raise exception 'The payment order was not found.';
  end if;

  select *
  into v_payment
  from public.marketplace_order_payments
  where id = p_payment_id
  for update;

  if not found or v_payment.status <> 'submitted' then
    raise exception 'Only submitted payments can be reviewed.';
  end if;

  if p_status = 'verified' then
    if v_payment.transaction_reference is null
       or btrim(v_payment.transaction_reference) = '' then
      raise exception 'Transaction reference is required.';
    end if;

    if v_order.status in ('cancelled', 'completed') then
      raise exception 'This order is not eligible for payment verification.';
    end if;

    if exists (
      select 1
      from public.marketplace_order_payments
      where order_id = v_order_id
        and status = 'verified'
        and id <> v_payment.id
    ) then
      raise exception 'Another payment has already been verified for this order.';
    end if;

    update public.marketplace_order_payments
    set status = 'verified',
        platform_fee_bps = 2000,
        verified_at = now(),
        verified_by = auth.uid(),
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    where id = p_payment_id;

    update public.orders
    set status = 'confirmed',
        updated_at = now()
    where id = v_payment.order_id
      and status in ('pending', 'confirmed');
  else
    update public.marketplace_order_payments
    set status = 'rejected',
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    where id = p_payment_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', p_status,
    'commission_percent_after_completion', case when p_status = 'verified' then 20 else null end,
    'commission_recorded', false
  );
end;
$function$;



-- Recognize the agency commission only after the order is fulfilled.
-- Payment verification confirms receipt and moves the order to confirmed;
-- it does not yet book platform revenue or allocate seller settlement.
create or replace function public.admin_complete_marketplace_order(
  p_order_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_payment public.marketplace_order_payments%rowtype;
  v_platform numeric(20,6);
  v_settlement numeric(20,6);
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order was not found.';
  end if;

  if v_order.status not in ('confirmed', 'in_progress', 'completed') then
    raise exception 'Only paid and confirmed orders can be completed.';
  end if;

  select *
  into v_payment
  from public.marketplace_order_payments
  where order_id = p_order_id
    and status = 'verified'
  for update;

  if not found then
    raise exception 'A verified payment is required before completing this order.';
  end if;

  if exists (
    select 1
    from public.marketplace_platform_revenue
    where payment_id = v_payment.id
  ) then
    update public.orders
    set status = 'completed',
        updated_at = now()
    where id = p_order_id
      and status <> 'completed';

    return jsonb_build_object(
      'ok', true,
      'already_recorded', true,
      'commission_percent', 20
    );
  end if;

  -- The buyer pays the agreed gross price. The 20% fee is deducted from
  -- the seller's proceeds; it is not added as a buyer surcharge.
  v_platform := round(
    v_payment.amount * 0.20,
    case
      when v_payment.currency = 'USDT' then 6
      when v_payment.currency = 'RWF' then 0
      else 2
    end
  );
  v_settlement := v_payment.amount - v_platform;

  insert into public.marketplace_platform_revenue (
    payment_id, order_id, gross_received, platform_fee_bps,
    platform_revenue, provider_settlement, currency, confirmed_by
  )
  values (
    v_payment.id, v_payment.order_id, v_payment.amount, 2000,
    v_platform, v_settlement, v_payment.currency, auth.uid()
  );

  update public.orders
  set status = 'completed',
      updated_at = now()
  where id = p_order_id;

  return jsonb_build_object(
    'ok', true,
    'already_recorded', false,
    'commission_percent', 20,
    'commission_amount', v_platform,
    'seller_settlement_amount', v_settlement,
    'currency', v_payment.currency
  );
end;
$function$;

revoke all on function public.admin_complete_marketplace_order(uuid) from public, anon;
grant execute on function public.admin_complete_marketplace_order(uuid) to authenticated;

-- Enforce the one-verified-payment rule for every writer, not only these RPCs.
-- Fail safely with a clear diagnostic if legacy duplicates exist.
do $preflight$
begin
  if exists (
    select 1
    from public.marketplace_order_payments
    where status = 'verified'
    group by order_id
    having count(*) > 1
  ) then
    raise exception 'Cannot add one-verified-payment index: legacy orders contain multiple verified payments. Reconcile them before retrying.';
  end if;
end;
$preflight$;

create unique index if not exists marketplace_order_payments_one_verified_per_order
  on public.marketplace_order_payments (order_id)
  where status = 'verified';

-- Admin RPCs must not be executable by anon/PUBLIC callers.
revoke all on function public.admin_create_marketplace_payment_request(uuid, text, integer) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid, text, integer) to authenticated;

revoke all on function public.admin_update_marketplace_order_payment(uuid, text, text) from public, anon;
grant execute on function public.admin_update_marketplace_order_payment(uuid, text, text) to authenticated;
