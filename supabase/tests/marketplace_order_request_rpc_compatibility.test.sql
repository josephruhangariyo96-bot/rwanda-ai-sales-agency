-- Regression test for the legacy seven-argument AI Market order RPC.
-- Run only against a disposable database after applying the exact migration
-- chain through 20261211190000_ai_market_customer_payment_choice.sql.
-- All inserted orders are rolled back.

BEGIN;

DO $test$
DECLARE
  v_legacy_oid oid;
  v_new_oid oid;
  v_order_number text;
  v_email text;
BEGIN
  v_legacy_oid := to_regprocedure(
    'public.submit_marketplace_order_request(text,text,text,text,text,boolean,integer)'
  );
  v_new_oid := to_regprocedure(
    'public.submit_marketplace_order_request(text,text,text,text,text,boolean,text,integer)'
  );

  IF v_legacy_oid IS NULL OR v_new_oid IS NULL THEN
    RAISE EXCEPTION 'Both legacy seven-argument and new eight-argument RPC signatures must exist.';
  END IF;

  IF NOT has_function_privilege('anon', v_legacy_oid, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_legacy_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'Legacy RPC must remain executable by anon and authenticated.';
  END IF;

  IF NOT has_function_privilege('anon', v_new_oid, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_new_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'New RPC must remain executable by anon and authenticated.';
  END IF;

  IF (SELECT pronargdefaults FROM pg_proc WHERE oid = v_legacy_oid) <> 1 THEN
    RAISE EXCEPTION 'Legacy RPC must preserve its default quantity argument.';
  END IF;

  -- Legacy call with explicit quantity (seventh argument is INTEGER).
  v_email := 'legacy-explicit-' || gen_random_uuid()::text || '@example.invalid';
  SELECT order_number INTO v_order_number
  FROM public.submit_marketplace_order_request(
    'Regression Customer', v_email, NULL,
    'Business website or landing page',
    'Please build a small business website.', true, 2::integer
  );

  IF v_order_number IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE order_number = v_order_number AND quantity = 2
      AND preferred_payment_method = 'momo' AND currency = 'RWF'
  ) THEN
    RAISE EXCEPTION 'Legacy explicit-quantity call did not create the expected MoMo order.';
  END IF;

  -- Legacy call omitting the defaulted seventh argument.
  v_email := 'legacy-default-' || gen_random_uuid()::text || '@example.invalid';
  SELECT order_number INTO v_order_number
  FROM public.submit_marketplace_order_request(
    'Regression Customer', v_email, NULL,
    'AI-assisted content package',
    'Please prepare a small content package.', true
  );

  IF v_order_number IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE order_number = v_order_number AND quantity = 1
      AND preferred_payment_method = 'momo' AND currency = 'RWF'
  ) THEN
    RAISE EXCEPTION 'Legacy default-quantity call did not create the expected MoMo order.';
  END IF;

  -- New call: seventh argument is TEXT, selecting the new overload.
  v_email := 'new-overload-' || gen_random_uuid()::text || '@example.invalid';
  SELECT order_number INTO v_order_number
  FROM public.submit_marketplace_order_request(
    'Regression Customer', v_email, NULL,
    'AI customer-support assistant',
    'Please configure customer support automation.', true, 'momo'::text
  );

  IF v_order_number IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE order_number = v_order_number AND quantity = 1
      AND preferred_payment_method = 'momo' AND currency = 'RWF'
  ) THEN
    RAISE EXCEPTION 'New payment-choice overload did not create the expected MoMo order.';
  END IF;

  -- New USDT path: configure a syntactically valid test wallet inside this
  -- transaction; the settings change and created order are rolled back below.
  UPDATE public.site_settings
  SET crypto_enabled = true,
      crypto_wallet_address = 'T' || repeat('A', 33),
      crypto_asset = 'USDT',
      crypto_network = 'TRC20'
  WHERE id = 1;

  v_email := 'new-crypto-' || gen_random_uuid()::text || '@example.invalid';
  SELECT order_number INTO v_order_number
  FROM public.submit_marketplace_order_request(
    'Regression Customer', v_email, NULL,
    'WhatsApp Business workflow planning',
    'Please plan an automated WhatsApp workflow.', true, 'crypto'::text
  );

  IF v_order_number IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE order_number = v_order_number AND quantity = 1
      AND preferred_payment_method = 'crypto' AND currency = 'USDT'
  ) THEN
    RAISE EXCEPTION 'New payment-choice overload did not create the expected USDT order.';
  END IF;
END;
$test$;

ROLLBACK;
