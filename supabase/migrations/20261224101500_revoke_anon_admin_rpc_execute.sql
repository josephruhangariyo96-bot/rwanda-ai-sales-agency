-- Remove unintended anonymous execution grants from privileged admin RPCs.
-- Keep authenticated execution because each function enforces auth.uid() and admin role.
REVOKE ALL ON FUNCTION public.wallet_admin_review_deposit(uuid, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wallet_admin_review_withdrawal(uuid, boolean, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_mark_marketplace_seller_settlement_paid(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.wallet_admin_review_deposit(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_admin_review_withdrawal(uuid, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_mark_marketplace_seller_settlement_paid(uuid, text) TO authenticated;
