-- Reconcile AI Market quotation acceptance with the single-verified-payment invariant.
-- This migration follows the quote-acceptance and public-RPC rate-limit migrations.
-- It is review-only until the PR is approved and deployed.

-- Preserve legacy USD payment records while allowing the explicitly selected USDT asset.
-- Quote acceptance stores USDT for USDT TRC20 orders, while the original payment
-- lifecycle allowed only USD/RWF. Extend both ledgers without rewriting legacy USD.
alter table public.marketplace_order_payments
  drop constraint if exists marketplace_order_payments_currency_check;
alter table public.marketplace_order_payments
  add constraint marketplace_order_payments_currency_check
  check (currency in ('USD', 'RWF', 'USDT')) not valid;
alter table public.marketplace_order_payments
  validate constraint marketplace_order_payments_currency_check;

alter table public.marketplace_platform_revenue
  drop constraint if exists marketplace_platform_revenue_currency_check;
alter table public.marketplace_platform_revenue
  add constraint marketplace_platform_revenue_currency_check
  check (currency in ('USD', 'RWF', 'USDT')) not valid;
alter table public.marketplace_platform_revenue
  validate constraint marketplace_platform_revenue_currency_check;

-- Fail safely rather than silently choosing between legacy duplicate payments.
do $preflight$
begin
  if exists (
    select 1
    from public.marketplace_order_payments
    where status = 'verified'
    group by order_id
    having count(*) > 1
  ) then
    raise exception 'Cannot enforce one verified payment per order: reconcile legacy duplicate verified payments first.';
  end if;
end;
$preflight$;

create unique index if not exists marketplace_order_payments_one_verified_per_order_idx
  on public.marketplace_order_payments (order_id)
  where status = 'verified';

-- Keep quote acceptance and payment safety in the same final RPC definition.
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
  v_crypto_asset text := '';
  v_crypto_network text := '';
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

  -- Revalidate crypto checkout settings at payment-request time; public intake
  -- validation alone is not sufficient because settings may change afterward.
  if p_method = 'crypto' then
    select coalesce(crypto_enabled, false),
           coalesce(crypto_wallet_address, ''),
           coalesce(crypto_asset, ''),
           coalesce(crypto_network, '')
      into v_crypto_enabled, v_crypto_wallet, v_crypto_asset, v_crypto_network
    from public.site_settings
    where id = 1;

    if not coalesce(v_crypto_enabled, false)
       or v_crypto_asset <> 'USDT'
       or v_crypto_network <> 'TRC20'
       or length(v_crypto_wallet) <> 34
       or v_crypto_wallet !~ '^T[1-9A-HJ-NP-Za-km-z]{33}' then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;
  if v_order.quote_status <> 'accepted' then
    raise exception 'Customer must accept the quotation before payment.' using errcode = '22023';
  end if;
  if v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    raise exception 'The accepted quotation has expired; issue a new quotation.' using errcode = '22023';
  end if;
  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;
  -- Match the active customer order-intake and quote contract: USDT TRC20
  -- orders are denominated in USDT; MTN MoMo orders are denominated in RWF.
  -- Legacy USD ledger rows remain supported and are never rewritten.
  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id and status = 'verified'
  ) then
    raise exception 'This order already has a verified payment.' using errcode = '23505';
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
  if p_status is null or p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payment status.' using errcode = '22023';
  end if;

  select order_id into v_order_id
  from public.marketplace_order_payments
  where id = p_payment_id;
  if not found then
    raise exception 'Payment was not found.';
  end if;

  -- Always lock order before payment to match the creation RPC.
  select * into v_order
  from public.orders
  where id = v_order_id
  for update;
  if not found then
    raise exception 'The payment order was not found.';
  end if;

  select * into v_payment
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
    if v_order.quote_status <> 'accepted' then
      raise exception 'The customer must accept the quotation before payment verification.';
    end if;
    -- Quote expiry is enforced at customer acceptance and payment-request creation.
    -- Once accepted and a payment request exists, later admin review must not
    -- invalidate that in-flight payment merely because the original quote date passed.
    if exists (
      select 1 from public.marketplace_order_payments
      where order_id = v_order_id and status = 'verified' and id <> v_payment.id
    ) then
      raise exception 'Another payment has already been verified for this order.' using errcode = '23505';
    end if;

    update public.marketplace_order_payments
    set status = 'verified',
        platform_fee_bps = 2000,
        verified_at = now(),
        verified_by = auth.uid(),
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    where id = p_payment_id;

    update public.orders
    set status = 'confirmed', updated_at = now()
    where id = v_payment.order_id and status in ('pending', 'confirmed');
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

-- Record the 20% platform commission only after fulfillment, exactly once.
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

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order was not found.';
  end if;
  if v_order.status not in ('confirmed', 'in_progress', 'completed') then
    raise exception 'Only paid and confirmed orders can be completed.';
  end if;

  select * into v_payment
  from public.marketplace_order_payments
  where order_id = p_order_id and status = 'verified'
  for update;
  if not found then
    raise exception 'A verified payment is required before completing this order.';
  end if;

  if exists (
    select 1 from public.marketplace_platform_revenue where payment_id = v_payment.id
  ) then
    update public.orders set status = 'completed', updated_at = now()
    where id = p_order_id and status <> 'completed';
    return jsonb_build_object('ok', true, 'already_recorded', true, 'commission_percent', 20);
  end if;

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
  ) values (
    v_payment.id, v_payment.order_id, v_payment.amount, 2000,
    v_platform, v_settlement, v_payment.currency, auth.uid()
  );

  update public.orders set status = 'completed', updated_at = now()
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

revoke all on function public.admin_create_marketplace_payment_request(uuid, text, integer) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid, text, integer) to authenticated;
revoke all on function public.admin_update_marketplace_order_payment(uuid, text, text) from public, anon;
grant execute on function public.admin_update_marketplace_order_payment(uuid, text, text) to authenticated;
revoke all on function public.admin_complete_marketplace_order(uuid) from public, anon;
grant execute on function public.admin_complete_marketplace_order(uuid) to authenticated;
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  -- Serialize payment-request creation and verification on the order row.
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;
  if v_order.quote_status <> 'accepted' then
    raise exception 'Customer must accept the quotation before payment.' using errcode = '22023';
  end if;
  if v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    raise exception 'The accepted quotation has expired; issue a new quotation.' using errcode = '22023';
  end if;
  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;
  -- Match the active customer order-intake and quote contract: USDT TRC20
  -- orders are denominated in USDT; MTN MoMo orders are denominated in RWF.
  -- Legacy USD ledger rows remain supported and are never rewritten.
  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id and status = 'verified'
  ) then
    raise exception 'This order already has a verified payment.' using errcode = '23505';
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
  if p_status is null or p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payment status.' using errcode = '22023';
  end if;

  select order_id into v_order_id
  from public.marketplace_order_payments
  where id = p_payment_id;
  if not found then
    raise exception 'Payment was not found.';
  end if;

  -- Always lock order before payment to match the creation RPC.
  select * into v_order
  from public.orders
  where id = v_order_id
  for update;
  if not found then
    raise exception 'The payment order was not found.';
  end if;

  select * into v_payment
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
    if v_order.quote_status <> 'accepted' then
      raise exception 'The customer must accept the quotation before payment verification.';
    end if;
    -- Quote expiry is enforced at customer acceptance and payment-request creation.
    -- Once accepted and a payment request exists, later admin review must not
    -- invalidate that in-flight payment merely because the original quote date passed.
    if exists (
      select 1 from public.marketplace_order_payments
      where order_id = v_order_id and status = 'verified' and id <> v_payment.id
    ) then
      raise exception 'Another payment has already been verified for this order.' using errcode = '23505';
    end if;

    update public.marketplace_order_payments
    set status = 'verified',
        platform_fee_bps = 2000,
        verified_at = now(),
        verified_by = auth.uid(),
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    where id = p_payment_id;

    update public.orders
    set status = 'confirmed', updated_at = now()
    where id = v_payment.order_id and status in ('pending', 'confirmed');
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

-- Record the 20% platform commission only after fulfillment, exactly once.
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

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order was not found.';
  end if;
  if v_order.status not in ('confirmed', 'in_progress', 'completed') then
    raise exception 'Only paid and confirmed orders can be completed.';
  end if;

  select * into v_payment
  from public.marketplace_order_payments
  where order_id = p_order_id and status = 'verified'
  for update;
  if not found then
    raise exception 'A verified payment is required before completing this order.';
  end if;

  if exists (
    select 1 from public.marketplace_platform_revenue where payment_id = v_payment.id
  ) then
    update public.orders set status = 'completed', updated_at = now()
    where id = p_order_id and status <> 'completed';
    return jsonb_build_object('ok', true, 'already_recorded', true, 'commission_percent', 20);
  end if;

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
  ) values (
    v_payment.id, v_payment.order_id, v_payment.amount, 2000,
    v_platform, v_settlement, v_payment.currency, auth.uid()
  );

  update public.orders set status = 'completed', updated_at = now()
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

revoke all on function public.admin_create_marketplace_payment_request(uuid, text, integer) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid, text, integer) to authenticated;
revoke all on function public.admin_update_marketplace_order_payment(uuid, text, text) from public, anon;
grant execute on function public.admin_update_marketplace_order_payment(uuid, text, text) to authenticated;
revoke all on function public.admin_complete_marketplace_order(uuid) from public, anon;
grant execute on function public.admin_complete_marketplace_order(uuid) to authenticated;
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;
  if v_order.quote_status <> 'accepted' then
    raise exception 'Customer must accept the quotation before payment.' using errcode = '22023';
  end if;
  if v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    raise exception 'The accepted quotation has expired; issue a new quotation.' using errcode = '22023';
  end if;
  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;
  -- Match the active customer order-intake and quote contract: USDT TRC20
  -- orders are denominated in USDT; MTN MoMo orders are denominated in RWF.
  -- Legacy USD ledger rows remain supported and are never rewritten.
  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id and status = 'verified'
  ) then
    raise exception 'This order already has a verified payment.' using errcode = '23505';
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
  if p_status is null or p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payment status.' using errcode = '22023';
  end if;

  select order_id into v_order_id
  from public.marketplace_order_payments
  where id = p_payment_id;
  if not found then
    raise exception 'Payment was not found.';
  end if;

  -- Always lock order before payment to match the creation RPC.
  select * into v_order
  from public.orders
  where id = v_order_id
  for update;
  if not found then
    raise exception 'The payment order was not found.';
  end if;

  select * into v_payment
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
    if v_order.quote_status <> 'accepted' then
      raise exception 'The customer must accept the quotation before payment verification.';
    end if;
    -- Quote expiry is enforced at customer acceptance and payment-request creation.
    -- Once accepted and a payment request exists, later admin review must not
    -- invalidate that in-flight payment merely because the original quote date passed.
    if exists (
      select 1 from public.marketplace_order_payments
      where order_id = v_order_id and status = 'verified' and id <> v_payment.id
    ) then
      raise exception 'Another payment has already been verified for this order.' using errcode = '23505';
    end if;

    update public.marketplace_order_payments
    set status = 'verified',
        platform_fee_bps = 2000,
        verified_at = now(),
        verified_by = auth.uid(),
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    where id = p_payment_id;

    update public.orders
    set status = 'confirmed', updated_at = now()
    where id = v_payment.order_id and status in ('pending', 'confirmed');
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

-- Record the 20% platform commission only after fulfillment, exactly once.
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

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order was not found.';
  end if;
  if v_order.status not in ('confirmed', 'in_progress', 'completed') then
    raise exception 'Only paid and confirmed orders can be completed.';
  end if;

  select * into v_payment
  from public.marketplace_order_payments
  where order_id = p_order_id and status = 'verified'
  for update;
  if not found then
    raise exception 'A verified payment is required before completing this order.';
  end if;

  if exists (
    select 1 from public.marketplace_platform_revenue where payment_id = v_payment.id
  ) then
    update public.orders set status = 'completed', updated_at = now()
    where id = p_order_id and status <> 'completed';
    return jsonb_build_object('ok', true, 'already_recorded', true, 'commission_percent', 20);
  end if;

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
  ) values (
    v_payment.id, v_payment.order_id, v_payment.amount, 2000,
    v_platform, v_settlement, v_payment.currency, auth.uid()
  );

  update public.orders set status = 'completed', updated_at = now()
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

revoke all on function public.admin_create_marketplace_payment_request(uuid, text, integer) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid, text, integer) to authenticated;
revoke all on function public.admin_update_marketplace_order_payment(uuid, text, text) from public, anon;
grant execute on function public.admin_update_marketplace_order_payment(uuid, text, text) to authenticated;
revoke all on function public.admin_complete_marketplace_order(uuid) from public, anon;
grant execute on function public.admin_complete_marketplace_order(uuid) to authenticated;
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  -- Serialize payment-request creation and verification on the order row.
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.total_amount <= 0
     or v_order.status in ('cancelled', 'completed') then
    raise exception 'Order is not ready for payment.';
  end if;
  if v_order.quote_status <> 'accepted' then
    raise exception 'Customer must accept the quotation before payment.' using errcode = '22023';
  end if;
  if v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    raise exception 'The accepted quotation has expired; issue a new quotation.' using errcode = '22023';
  end if;
  if p_method is distinct from v_order.preferred_payment_method then
    raise exception 'Payment method must match the customer preference.' using errcode = '22023';
  end if;
  -- Match the active customer order-intake and quote contract: USDT TRC20
  -- orders are denominated in USDT; MTN MoMo orders are denominated in RWF.
  -- Legacy USD ledger rows remain supported and are never rewritten.
  if (p_method = 'momo' and v_order.currency <> 'RWF')
     or (p_method = 'crypto' and v_order.currency <> 'USDT') then
    raise exception 'MTN MoMo orders must use RWF and USDT TRC20 orders must use USDT.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id and status = 'verified'
  ) then
    raise exception 'This order already has a verified payment.' using errcode = '23505';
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
  if p_status is null or p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payment status.' using errcode = '22023';
  end if;

  select order_id into v_order_id
  from public.marketplace_order_payments
  where id = p_payment_id;
  if not found then
    raise exception 'Payment was not found.';
  end if;

  -- Always lock order before payment to match the creation RPC.
  select * into v_order
  from public.orders
  where id = v_order_id
  for update;
  if not found then
    raise exception 'The payment order was not found.';
  end if;

  select * into v_payment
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
    if v_order.quote_status <> 'accepted' then
      raise exception 'The customer must accept the quotation before payment verification.';
    end if;
    -- Quote expiry is enforced at customer acceptance and payment-request creation.
    -- Once accepted and a payment request exists, later admin review must not
    -- invalidate that in-flight payment merely because the original quote date passed.
    if exists (
      select 1 from public.marketplace_order_payments
      where order_id = v_order_id and status = 'verified' and id <> v_payment.id
    ) then
      raise exception 'Another payment has already been verified for this order.' using errcode = '23505';
    end if;

    update public.marketplace_order_payments
    set status = 'verified',
        platform_fee_bps = 2000,
        verified_at = now(),
        verified_by = auth.uid(),
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    where id = p_payment_id;

    update public.orders
    set status = 'confirmed', updated_at = now()
    where id = v_payment.order_id and status in ('pending', 'confirmed');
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

-- Record the 20% platform commission only after fulfillment, exactly once.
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

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order was not found.';
  end if;
  if v_order.status not in ('confirmed', 'in_progress', 'completed') then
    raise exception 'Only paid and confirmed orders can be completed.';
  end if;

  select * into v_payment
  from public.marketplace_order_payments
  where order_id = p_order_id and status = 'verified'
  for update;
  if not found then
    raise exception 'A verified payment is required before completing this order.';
  end if;

  if exists (
    select 1 from public.marketplace_platform_revenue where payment_id = v_payment.id
  ) then
    update public.orders set status = 'completed', updated_at = now()
    where id = p_order_id and status <> 'completed';
    return jsonb_build_object('ok', true, 'already_recorded', true, 'commission_percent', 20);
  end if;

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
  ) values (
    v_payment.id, v_payment.order_id, v_payment.amount, 2000,
    v_platform, v_settlement, v_payment.currency, auth.uid()
  );

  update public.orders set status = 'completed', updated_at = now()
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

revoke all on function public.admin_create_marketplace_payment_request(uuid, text, integer) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid, text, integer) to authenticated;
revoke all on function public.admin_update_marketplace_order_payment(uuid, text, text) from public, anon;
grant execute on function public.admin_update_marketplace_order_payment(uuid, text, text) to authenticated;
revoke all on function public.admin_complete_marketplace_order(uuid) from public, anon;
grant execute on function public.admin_complete_marketplace_order(uuid) to authenticated;
