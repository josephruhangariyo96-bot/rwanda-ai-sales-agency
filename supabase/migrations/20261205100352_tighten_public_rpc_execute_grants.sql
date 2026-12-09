
-- Public checkout/contact RPCs are intentionally available to anonymous visitors.
-- Signed-in users do not need these SECURITY DEFINER entry points.
REVOKE EXECUTE ON FUNCTION public.create_payment_request(jsonb, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.lookup_payment(text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_crypto_proof(text, text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_lead(jsonb, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_payment_proof(text, text, text, text) FROM authenticated;
-- Keep role lookup available only to authenticated users.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
NOTIFY pgrst, 'reload schema';
