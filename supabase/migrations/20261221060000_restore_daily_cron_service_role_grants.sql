-- Restore the minimum service-role privileges required by the Daily Morning cron.
-- The scheduled handler uses getAdmin() to check for today's edition and then
-- insert a draft. It does not publish the edition.
-- Do not broaden anon/authenticated privileges or grant unrelated tables.

grant select, insert on table public.daily_morning_editions to service_role;

do $$
begin
  if not has_table_privilege('service_role', 'public.daily_morning_editions', 'select')
    or not has_table_privilege('service_role', 'public.daily_morning_editions', 'insert') then
    raise exception 'service_role must be able to read and prepare daily morning editions';
  end if;
end;
$$;
