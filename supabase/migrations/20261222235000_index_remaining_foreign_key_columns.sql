-- Add covering indexes for the remaining foreign keys reported by Supabase.
-- These are additive indexes only; no data, grants, or RLS policies change.
CREATE INDEX IF NOT EXISTS crypto_mining_profit_settlements_verified_by_idx
  ON public.crypto_mining_profit_settlements (verified_by);

CREATE INDEX IF NOT EXISTS crypto_mining_profit_withdrawal_requests_conversion_quote_idx
  ON public.crypto_mining_profit_withdrawal_requests (conversion_quote_id);
CREATE INDEX IF NOT EXISTS crypto_mining_profit_withdrawal_requests_owner_user_id_idx
  ON public.crypto_mining_profit_withdrawal_requests (owner_user_id);
CREATE INDEX IF NOT EXISTS crypto_mining_profit_withdrawal_requests_referrer_user_id_idx
  ON public.crypto_mining_profit_withdrawal_requests (referrer_user_id);
CREATE INDEX IF NOT EXISTS crypto_mining_profit_withdrawal_requests_reviewed_by_idx
  ON public.crypto_mining_profit_withdrawal_requests (reviewed_by);

CREATE INDEX IF NOT EXISTS marketplace_seller_products_reviewed_by_idx
  ON public.marketplace_seller_products (reviewed_by);
CREATE INDEX IF NOT EXISTS marketplace_seller_settlements_order_id_idx
  ON public.marketplace_seller_settlements (order_id);
CREATE INDEX IF NOT EXISTS marketplace_seller_settlements_paid_by_idx
  ON public.marketplace_seller_settlements (paid_by);
CREATE INDEX IF NOT EXISTS marketplace_sellers_reviewed_by_idx
  ON public.marketplace_sellers (reviewed_by);

CREATE INDEX IF NOT EXISTS member_memberships_plan_slug_idx
  ON public.member_memberships (plan_slug);
CREATE INDEX IF NOT EXISTS module_owner_commission_rules_updated_by_idx
  ON public.module_owner_commission_rules (updated_by);
CREATE INDEX IF NOT EXISTS orders_marketplace_product_id_idx
  ON public.orders (marketplace_product_id);
CREATE INDEX IF NOT EXISTS owner_mining_devices_created_by_idx
  ON public.owner_mining_devices (created_by);
CREATE INDEX IF NOT EXISTS wallet_conversion_quotes_created_by_idx
  ON public.wallet_conversion_quotes (created_by);
CREATE INDEX IF NOT EXISTS wallet_withdrawal_requests_conversion_quote_id_idx
  ON public.wallet_withdrawal_requests (conversion_quote_id);
