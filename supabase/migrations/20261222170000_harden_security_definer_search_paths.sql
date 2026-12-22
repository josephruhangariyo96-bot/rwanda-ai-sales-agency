-- Harden SECURITY DEFINER functions against search_path object shadowing.
-- All referenced application objects in these functions are schema-qualified.
-- Keep built-ins available through implicit pg_catalog lookup.
ALTER FUNCTION public.admin_record_module_verified_revenue(text, uuid, numeric, numeric, text, text, text, text, jsonb) SET search_path = '';
ALTER FUNCTION public.admin_set_member_module_access(uuid, text, boolean) SET search_path = '';
ALTER FUNCTION public.admin_set_owner_commission_status(uuid, text, text, jsonb) SET search_path = '';
ALTER FUNCTION public.capture_crypto_mining_owner_commission() SET search_path = '';
ALTER FUNCTION public.record_owner_commission_event(text, text, uuid, uuid, numeric, numeric, text, jsonb) SET search_path = '';
ALTER FUNCTION public.user_has_module_access(text) SET search_path = '';
ALTER FUNCTION public.wallet_admin_review_deposit(uuid, boolean, text) SET search_path = '';
ALTER FUNCTION public.wallet_admin_review_withdrawal(uuid, boolean, text, text) SET search_path = '';
ALTER FUNCTION public.wallet_submit_deposit(text, numeric, text, text) SET search_path = '';
