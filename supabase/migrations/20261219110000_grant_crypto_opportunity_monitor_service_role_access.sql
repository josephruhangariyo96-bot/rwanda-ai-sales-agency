-- The scheduled monitor uses the server-only service_role client.
-- Grant only the operations it needs; RLS remains enabled for client roles.
grant select on table public.crypto_opportunities to service_role;
grant insert on table public.crypto_opportunity_source_checks to service_role;

-- Refresh PostgREST after applying the grants so the API sees the updated privileges.
notify pgrst, 'reload schema';
