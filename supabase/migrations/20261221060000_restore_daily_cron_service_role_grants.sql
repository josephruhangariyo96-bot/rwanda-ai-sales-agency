-- Restore the minimum service-role privileges required by trusted daily jobs.
-- These jobs authenticate with CRON_SECRET and use getAdmin(); they must not
-- depend on anon/authenticated table policies or expose write access to clients.
-- Keep the grants narrowly scoped to the exact operations used by the jobs.

grant usage on schema public to service_role;

grant select on table public.crypto_opportunities to service_role;

grant select, insert on table public.crypto_opportunity_source_checks to service_role;

grant select, insert on table public.daily_morning_editions to service_role;

do $$
begin
  if not has_table_privilege('service_role', 'public.crypto_opportunities', 'select') then
    raise exception 'service_role must be able to read crypto_opportunities';
  end if;
  if not has_table_privilege('service_role', 'public.crypto_opportunity_source_checks', 'insert') then
    raise exception 'service_role must be able to persist crypto opportunity source checks';
  end if;
  if not has_table_privilege('service_role', 'public.daily_morning_editions', 'select')
    or not has_table_privilege('service_role', 'public.daily_morning_editions', 'insert') then
    raise exception 'service_role must be able to read and prepare daily morning editions';
  end if;
end;
$$;
