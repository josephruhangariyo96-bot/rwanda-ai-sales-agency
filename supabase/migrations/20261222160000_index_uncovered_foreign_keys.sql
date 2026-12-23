-- Add only the missing supporting index for a foreign key identified by the production catalog audit.
-- The other candidate FK indexes already exist from earlier migrations; do not duplicate them.
-- This does not change row visibility, permissions, balances, or payment logic.
  ON public.crypto_mining_profit_settlements (verified_by);

  ON public.crypto_mining_profit_withdrawal_requests (conversion_quote_id);

  ON public.crypto_mining_profit_withdrawal_requests (owner_user_id);

  ON public.crypto_mining_profit_withdrawal_requests (referrer_user_id);

  ON public.crypto_mining_profit_withdrawal_requests (reviewed_by);

  ON public.marketplace_seller_products (reviewed_by);

  ON public.marketplace_seller_settlements (order_id);

  ON public.marketplace_seller_settlements (paid_by);

  ON public.marketplace_sellers (reviewed_by);

  ON public.member_memberships (plan_slug);

  ON public.module_owner_commission_rules (updated_by);

  ON public.orders (marketplace_product_id);

  ON public.owner_mining_devices (created_by);

  ON public.wallet_conversion_quotes (created_by);

  ON public.wallet_withdrawal_requests (conversion_quote_id);

-- Additional uncovered foreign key found by the production catalog audit.
-- Existing partial indexes cover the non-null seller/member FK values.
-- Marketplace payment indexes are status-filtered, so they do not cover every order_id.
CREATE INDEX IF NOT EXISTS idx_marketplace_order_payments_order_id
  ON public.marketplace_order_payments (order_id);
