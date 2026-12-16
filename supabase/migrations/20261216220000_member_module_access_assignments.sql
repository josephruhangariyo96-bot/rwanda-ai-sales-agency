-- Explicit per-member module entitlements.
-- Public marketing pages remain public; protected member actions must call
-- user_has_module_access(module_key) before performing work or creating charges.

create table if not exists public.member_module_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_key text not null check (module_key in (
    'ai_market',
    'business_hub',
    'ai_world_studio',
    'jobs_careers',
    'automation_studio',
    'crypto_harvest_hub',
    'agency_services',
    'subscriptions'
  )),
  active boolean not null default true,
  granted_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, module_key)
);

create index if not exists member_module_access_user_active_idx
  on public.member_module_access (user_id, active, module_key);

alter table public.member_module_access enable row level security;

drop policy if exists member_module_access_read_own on public.member_module_access;
create policy member_module_access_read_own
  on public.member_module_access for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists member_module_access_admin_read on public.member_module_access;
create policy member_module_access_admin_read
  on public.member_module_access for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

revoke all on public.member_module_access from anon, authenticated;
grant select on public.member_module_access to authenticated;
grant all on public.member_module_access to service_role;

create or replace function public.admin_set_member_module_access(
  p_user_id uuid,
  p_module_key text,
  p_active boolean
)
returns public.member_module_access
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.member_module_access;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'Admin access required';
  end if;
  if p_user_id is null or p_active is null then
    raise exception 'User and access state are required';
  end if;
  if p_module_key not in (
    'ai_market',
    'business_hub',
    'ai_world_studio',
    'jobs_careers',
    'automation_studio',
    'crypto_harvest_hub',
    'agency_services',
    'subscriptions'
  ) then
    raise exception 'Unsupported module';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Member account not found';
  end if;

  insert into public.member_module_access (user_id, module_key, active, granted_by)
  values (p_user_id, p_module_key, p_active, auth.uid())
  on conflict (user_id, module_key) do update
    set active = excluded.active,
        granted_by = excluded.granted_by,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.admin_set_member_module_access(uuid, text, boolean)
  from public, anon;
grant execute on function public.admin_set_member_module_access(uuid, text, boolean)
  to authenticated;

create or replace function public.user_has_module_access(p_module_key text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when auth.uid() is null then false
    when public.has_role(auth.uid(), 'admin') then true
    else exists (
      select 1
      from public.member_module_access a
      where a.user_id = auth.uid()
        and a.module_key = p_module_key
        and a.active = true
    )
  end;
$$;

revoke all on function public.user_has_module_access(text) from public, anon;
grant execute on function public.user_has_module_access(text) to authenticated;

comment on table public.member_module_access is
  'Explicit admin-managed module entitlements. Members can read only their own assignments.';
comment on function public.user_has_module_access(text) is
  'Server-side entitlement check. Protected module actions must enforce this; public marketing routes remain public.';
