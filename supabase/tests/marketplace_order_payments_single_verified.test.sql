-- Regression test for the one-verified-payment-per-order invariant.
-- Run only against a disposable database after applying
-- 20261213170000_prevent_duplicate_verified_marketplace_payments.sql.
-- The entire test is rolled back; it creates no persistent test data.

BEGIN;

DO $test$
DECLARE
  v_order_id uuid := gen_random_uuid();
  v_first_reference text := 'TEST-' || gen_random_uuid()::text;
  v_second_reference text := 'TEST-' || gen_random_uuid()::text;
  v_duplicate_rejected boolean := false;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'marketplace_order_payments_one_verified_per_order_idx'
      AND indexdef ILIKE '%UNIQUE INDEX%'
      AND indexdef ILIKE '%WHERE (status = ''verified''::text)%'
  ) THEN
    RAISE EXCEPTION 'Expected partial unique index is missing or has an unexpected definition.';
  END IF;

  INSERT INTO public.orders (
    id, order_number, customer_name, customer_email, service,
    quantity, unit_price, total_amount, currency, status
  ) VALUES (
    v_order_id, 'TEST-' || gen_random_uuid()::text,
    'Regression Test', 'regression-test@example.invalid', 'Regression test order',
    1, 10, 10, 'USD', 'pending'
  );

  INSERT INTO public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps, status
  ) VALUES (
    v_order_id, v_first_reference, 'crypto', 10, 'USD', 2000, 'verified'
  );

  BEGIN
    INSERT INTO public.marketplace_order_payments (
      order_id, reference, method, amount, currency, platform_fee_bps, status
    ) VALUES (
      v_order_id, v_second_reference, 'crypto', 10, 'USD', 2000, 'verified'
    );
  EXCEPTION
    WHEN unique_violation THEN
      v_duplicate_rejected := true;
  END;

  IF NOT v_duplicate_rejected THEN
    RAISE EXCEPTION 'A second verified payment for the same order was accepted.';
  END IF;
END;
$test$;

ROLLBACK;
