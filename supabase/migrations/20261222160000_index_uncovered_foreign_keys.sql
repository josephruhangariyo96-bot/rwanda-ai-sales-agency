-- Add only the missing supporting index for a foreign key identified by the production catalog audit.
-- The other candidate FK indexes already exist from earlier migrations; do not duplicate them.
-- This does not change row visibility, permissions, balances, or payment logic.
CREATE INDEX IF NOT EXISTS idx_marketplace_order_payments_order_id
  ON public.marketplace_order_payments (order_id);
