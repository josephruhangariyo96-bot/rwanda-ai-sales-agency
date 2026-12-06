-- Temporary compatibility bridge: production still runs the previous
-- client-side RPC caller until the next Vercel deployment is available.
-- Revoke this grant in a follow-up migration immediately after that deploy.
grant execute on function public.submit_lead(jsonb, text) to anon;
grant execute on function public.create_payment_request(jsonb, text) to anon;
grant execute on function public.lookup_payment(text, text) to anon;
grant execute on function public.submit_crypto_proof(text, text, text) to anon;
grant execute on function public.submit_payment_proof(text, text, text, text) to anon;
