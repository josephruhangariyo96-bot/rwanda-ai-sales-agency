-- Remove only the 15 redundant indexes introduced by the first pass of
-- index_uncovered_foreign_keys. Equivalent original indexes from earlier
-- migrations remain in place; no constraints or table data are changed.
DROP INDEX IF EXISTS public.idx_crypto_mining_profit_settlements_verified_by;
DROP INDEX IF EXISTS public.idx_crypto_mining_profit_withdrawal_requests_conversion_quote_id;
DROP INDEX IF EXISTS public.idx_crypto_mining_profit_withdrawal_requests_owner_user_id;
DROP INDEX IF EXISTS public.idx_crypto_mining_profit_withdrawal_requests_referrer_user_id;
DROP INDEX IF EXISTS public.idx_crypto_mining_profit_withdrawal_requests_reviewed_by;
DROP INDEX IF EXISTS public.idx_marketplace_seller_products_reviewed_by;
DROP INDEX IF EXISTS public.idx_marketplace_seller_settlements_order_id;
DROP INDEX IF EXISTS public.idx_marketplace_seller_settlements_paid_by;
DROP INDEX IF EXISTS public.idx_marketplace_sellers_reviewed_by;
DROP INDEX IF EXISTS public.idx_member_memberships_plan_slug;
DROP INDEX IF EXISTS public.idx_module_owner_commission_rules_updated_by;
DROP INDEX IF EXISTS public.idx_orders_marketplace_product_id;
DROP INDEX IF EXISTS public.idx_owner_mining_devices_created_by;
DROP INDEX IF EXISTS public.idx_wallet_conversion_quotes_created_by;
DROP INDEX IF EXISTS public.idx_wallet_withdrawal_requests_conversion_quote_id;
