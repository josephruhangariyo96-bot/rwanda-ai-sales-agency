-- Add supporting indexes for foreign keys identified by the Supabase advisor.
-- These indexes do not change row visibility, permissions, balances, or payment logic.
-- Keep this migration additive and safe to replay.
CREATE INDEX IF NOT EXISTS idx_crypto_mining_profit_settlements_verified_by
  ON public.crypto_mining_profit_settlements (verified_by);

CREATE INDEX IF NOT EXISTS idx_crypto_mining_profit_withdrawal_requests_conversion_quote_id
  ON public.crypto_mining_profit_withdrawal_requests (conversion_quote_id);

CREATE INDEX IF NOT EXISTS idx_crypto_mining_profit_withdrawal_requests_owner_user_id
  ON public.crypto_mining_profit_withdrawal_requests (owner_user_id);

CREATE INDEX IF NOT EXISTS idx_crypto_mining_profit_withdrawal_requests_referrer_user_id
  ON public.crypto_mining_profit_withdrawal_requests (referrer_user_id);

CREATE INDEX IF NOT EXISTS idx_crypto_mining_profit_withdrawal_requests_reviewed_by
  ON public.crypto_mining_profit_withdrawal_requests (reviewed_by);

CREATE INDEX IF NOT EXISTS idx_marketplace_seller_products_reviewed_by
  ON public.marketplace_seller_products (reviewed_by);

CREATE INDEX IF NOT EXISTS idx_marketplace_seller_settlements_order_id
  ON public.marketplace_seller_settlements (order_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_seller_settlements_paid_by
  ON public.marketplace_seller_settlements (paid_by);

CREATE INDEX IF NOT EXISTS idx_marketplace_sellers_reviewed_by
  ON public.marketplace_sellers (reviewed_by);

CREATE INDEX IF NOT EXISTS idx_member_memberships_plan_slug
  ON public.member_memberships (plan_slug);

CREATE INDEX IF NOT EXISTS idx_module_owner_commission_rules_updated_by
  ON public.module_owner_commission_rules (updated_by);

CREATE INDEX IF NOT EXISTS idx_orders_marketplace_product_id
  ON public.orders (marketplace_product_id);

CREATE INDEX IF NOT EXISTS idx_owner_mining_devices_created_by
  ON public.owner_mining_devices (created_by);

CREATE INDEX IF NOT EXISTS idx_wallet_conversion_quotes_created_by
  ON public.wallet_conversion_quotes (created_by);

CREATE INDEX IF NOT EXISTS idx_wallet_withdrawal_requests_conversion_quote_id
  ON public.wallet_withdrawal_requests (conversion_quote_id);

-- Additional uncovered foreign keys found by the production catalog audit.
CREATE INDEX IF NOT EXISTS idx_marketplace_order_payments_order_id
  ON public.marketplace_order_payments (order_id);

CREATE INDEX IF NOT EXISTS idx_orders_marketplace_seller_id
  ON public.orders (marketplace_seller_id);

CREATE INDEX IF NOT EXISTS idx_owner_commission_ledger_member_user_id
  ON public.owner_commission_ledger (member_user_id);
