-- Restrict privileged public-intake RPCs to the trusted server-side Supabase client.
-- The TanStack server handlers call these with SUPABASE_SERVICE_ROLE_KEY.
-- Do not apply this migration until that secret is configured in Vercel and the app release is ready.
revoke execute on function public.create_payment_request(jsonb, text) from public, anon, authenticated;
revoke execute on function public.lookup_payment(text, text) from public, anon, authenticated;
revoke execute on function public.submit_crypto_proof(text, text, text) from public, anon, authenticated;
revoke execute on function public.submit_lead(jsonb, text) from public, anon, authenticated;
revoke execute on function public.submit_payment_proof(text, text, text, text) from public, anon, authenticated;

grant execute on function public.create_payment_request(jsonb, text) to service_role;
grant execute on function public.lookup_payment(text, text) to service_role;
grant execute on function public.submit_crypto_proof(text, text, text) to service_role;
grant execute on function public.submit_lead(jsonb, text) to service_role;
grant execute on function public.submit_payment_proof(text, text, text, text) to service_role;
