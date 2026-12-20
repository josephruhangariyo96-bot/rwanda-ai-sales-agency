-- Keep employer registration creation behind the trusted server wrapper.
-- The application invokes this RPC with getAdmin() after deriving a server-side
-- HMAC IP digest. Direct browser execution bypasses that trusted boundary.
revoke all on function public.create_jobs_employer_registration(jsonb, text)
  from public, anon, authenticated;
grant execute on function public.create_jobs_employer_registration(jsonb, text)
  to service_role;
