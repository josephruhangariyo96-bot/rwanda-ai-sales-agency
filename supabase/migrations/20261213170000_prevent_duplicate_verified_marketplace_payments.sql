-- Keep the one-verified-payment database invariant without redefining
-- AI Market payment RPCs. The canonical admin_create_marketplace_payment_request
-- and admin_update_marketplace_order_payment implementations are defined by
-- 20261212180000_ai_market_quote_payment_integrity.sql (PR #274), which must
-- remain authoritative because it enforces accepted, unexpired quotes and
-- the active RWF/USDT currency contract.
--
-- This migration is intentionally additive. In particular, do not recreate
-- either RPC here: a later migration must not replace quote checks or change
-- USDT into USD.

DO $preflight$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.marketplace_order_payments
    WHERE status = 'verified'
    GROUP BY order_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot enforce one verified payment per order: reconcile legacy duplicate verified payments first.';
  END IF;
END;
$preflight$;

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_order_payments_one_verified_per_order_idx
  ON public.marketplace_order_payments (order_id)
  WHERE status = 'verified';

-- Rehearse this migration on a disposable database after production
-- migration-history reconciliation. Do not apply directly to production.
