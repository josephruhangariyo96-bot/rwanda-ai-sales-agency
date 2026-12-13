-- Prevent multiple verified marketplace payments for one order.
--
-- Concurrency contract:
--   1. Both payment creation and payment review lock the parent order first.
--   2. The order lock serializes all payment state transitions for that order.
--   3. A second verified payment is rejected before revenue is inserted.
--
-- A partial unique index is the final database-level invariant. The current
-- production inspection found zero verified payment rows before this proposal.
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_order_payments_one_verified_per_order_idx
  ON public.marketplace_order_payments (order_id)
  WHERE status = 'verified';

-- IMPORTANT: This migration is a reviewed proposal only. Do not apply to
-- production until issue #106 (production migration-history reconciliation)
-- is completed and this exact migration is rehearsed on a disposable database.

CREATE OR REPLACE FUNCTION public.admin_create_marketplace_payment_request(
  p_order_id uuid,
  p_method text,
  p_platform_fee_bps integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_order public.orders%rowtype;
  v_ref text;
  v_payment public.marketplace_order_payments%rowtype;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required.' USING errcode = '42501';
  END IF;

  IF p_method IS NULL OR p_method NOT IN ('momo', 'crypto') THEN
    RAISE EXCEPTION 'Invalid payment method.' USING errcode = '22023';
  END IF;

  IF p_platform_fee_bps IS DISTINCT FROM 2000 THEN
    RAISE EXCEPTION 'Only the configured fixed commission is supported.' USING errcode = '22023';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_order.total_amount <= 0
     OR v_order.status IN ('cancelled', 'completed') THEN
    RAISE EXCEPTION 'Order is not ready for payment.';
  END IF;

  IF (p_method = 'momo' AND v_order.currency <> 'RWF')
     OR (p_method = 'crypto' AND v_order.currency <> 'USD') THEN
    RAISE EXCEPTION 'MTN MoMo orders must use RWF and USDT orders must use USD.'
      USING errcode = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_order_payments
    WHERE order_id = p_order_id
      AND status = 'verified'
  ) THEN
    RAISE EXCEPTION 'This order already has a verified payment.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_order_payments
    WHERE order_id = p_order_id
      AND status IN ('pending', 'submitted')
  ) THEN
    RAISE EXCEPTION 'An open payment request already exists for this order.';
  END IF;

  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  INSERT INTO public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  )
  VALUES (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  )
  RETURNING * INTO v_payment;

  RETURN jsonb_build_object(
    'ok', true,
    'reference', v_payment.reference,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'platform_fee_percent', 20
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_marketplace_order_payment(
  p_payment_id uuid,
  p_status text,
  p_admin_notes text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_order_id uuid;
  v_order public.orders%rowtype;
  v_payment public.marketplace_order_payments%rowtype;
  v_platform numeric(14,2);
  v_settlement numeric(14,2);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admin access required.' USING errcode = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('verified', 'rejected') THEN
    RAISE EXCEPTION 'Invalid payment status.';
  END IF;

  -- Read the parent key without taking a payment-row lock. All state-changing
  -- paths acquire locks in the same order: parent order, then payment row.
  SELECT order_id INTO v_order_id
  FROM public.marketplace_order_payments
  WHERE id = p_payment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = v_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF p_status = 'verified'
     AND v_order.status IN ('cancelled', 'completed') THEN
    RAISE EXCEPTION 'A cancelled or completed order cannot receive a verified payment.';
  END IF;

  SELECT * INTO v_payment
  FROM public.marketplace_order_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND OR v_payment.status <> 'submitted' THEN
    RAISE EXCEPTION 'Only submitted payments can be reviewed.';
  END IF;

  IF p_status = 'verified' THEN
    IF v_payment.transaction_reference IS NULL
       OR btrim(v_payment.transaction_reference) = '' THEN
      RAISE EXCEPTION 'Transaction reference is required.';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.marketplace_order_payments
      WHERE order_id = v_payment.order_id
        AND id <> v_payment.id
        AND status = 'verified'
    ) THEN
      RAISE EXCEPTION 'This order already has a different verified payment.';
    END IF;

    v_platform := round(v_payment.amount * 0.20, 2);
    v_settlement := v_payment.amount - v_platform;

    UPDATE public.marketplace_order_payments
    SET status = 'verified',
        platform_fee_bps = 2000,
        verified_at = now(),
        verified_by = auth.uid(),
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    WHERE id = p_payment_id;

    INSERT INTO public.marketplace_platform_revenue (
      payment_id, order_id, gross_received, platform_fee_bps,
      platform_revenue, provider_settlement, currency, confirmed_by
    )
    VALUES (
      v_payment.id, v_payment.order_id, v_payment.amount, 2000,
      v_platform, v_settlement, v_payment.currency, auth.uid()
    );

    UPDATE public.orders
    SET status = 'confirmed', updated_at = now()
    WHERE id = v_payment.order_id
      AND status IN ('pending', 'confirmed');
  ELSE
    UPDATE public.marketplace_order_payments
    SET status = 'rejected',
        admin_notes = nullif(left(coalesce(p_admin_notes, ''), 2000), '')
    WHERE id = p_payment_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'status', p_status,
    'platform_fee_percent', CASE WHEN p_status = 'verified' THEN 20 ELSE NULL END
  );
END;
$function$;
