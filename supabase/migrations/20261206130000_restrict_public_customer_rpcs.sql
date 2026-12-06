-- Keep customer-facing database RPCs behind validated server functions.
-- The server-only Supabase service-role client invokes these functions; public
-- clients must not call SECURITY DEFINER RPCs directly through PostgREST.
revoke execute on function public.submit_lead(jsonb, text) from public, anon, authenticated;
revoke execute on function public.create_payment_request(jsonb, text) from public, anon, authenticated;
revoke execute on function public.lookup_payment(text, text) from public, anon, authenticated;
revoke execute on function public.submit_crypto_proof(text, text, text) from public, anon, authenticated;
revoke execute on function public.submit_payment_proof(text, text, text, text) from public, anon, authenticated;

grant execute on function public.submit_lead(jsonb, text) to service_role;
grant execute on function public.create_payment_request(jsonb, text) to service_role;
grant execute on function public.lookup_payment(text, text) to service_role;
grant execute on function public.submit_crypto_proof(text, text, text) to service_role;
grant execute on function public.submit_payment_proof(text, text, text, text) to service_role;
