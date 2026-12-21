-- The server-only opportunity checks endpoint reads the latest observations
-- before presenting the member/admin status. Keep the table private to clients:
-- authenticated/anon receive no new grants and the existing admin-only RLS policy
-- remains unchanged. service_role bypasses RLS and needs explicit table SELECT.
grant select on table public.crypto_opportunity_source_checks to service_role;

do $$
begin
  if not has_table_privilege('service_role', 'public.crypto_opportunity_source_checks', 'select') then
    raise exception 'service_role must be able to read crypto opportunity source checks';
  end if;
end;
$$;
