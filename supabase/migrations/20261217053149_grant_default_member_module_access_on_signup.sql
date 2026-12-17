-- Grant all standard product modules to every newly registered member.
-- The access grant is attributed to the configured platform owner.
-- This only unlocks module entry points; paid offers, purchases, mining contracts,
-- withdrawals and rewards remain subject to their own payment and verification gates.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.grant_default_member_module_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_granted_by uuid;
begin
  select owner_user_id
    into v_granted_by
  from public.owner_commission_settings
  where singleton = true
    and active = true;

  if v_granted_by is null then
    raise warning 'Default module access was skipped for new user % because active owner settings are unavailable.', new.id;
    return new;
  end if;

  insert into public.member_module_access (user_id, module_key, active, granted_by)
  select
    new.id,
    module_key,
    true,
    v_granted_by
  from pg_catalog.unnest(array[
    'ai_market',
    'business_hub',
    'ai_world_studio',
    'jobs_careers',
    'automation_studio',
    'crypto_harvest_hub',
    'agency_services',
    'subscriptions'
  ]::text[]) as modules(module_key)
  on conflict (user_id, module_key) do nothing;

  return new;
exception
  when others then
    raise warning 'Default module access could not be granted for new user %: %', new.id, sqlerrm;
    return new;
end;
$function$;

revoke all on function private.grant_default_member_module_access() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_member_module_access on auth.users;
create trigger on_auth_user_created_member_module_access
after insert on auth.users
for each row
execute function private.grant_default_member_module_access();
