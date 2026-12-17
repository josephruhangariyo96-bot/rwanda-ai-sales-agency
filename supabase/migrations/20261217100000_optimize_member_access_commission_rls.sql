-- Improve member module access and owner commission settings query plans.
-- Consolidate duplicate SELECT policies while preserving owner/admin visibility.

create index if not exists member_module_access_granted_by_idx
  on public.member_module_access (granted_by);

create index if not exists owner_commission_settings_owner_user_id_idx
  on public.owner_commission_settings (owner_user_id);

drop policy if exists member_module_access_admin_read
  on public.member_module_access;
drop policy if exists member_module_access_read_own
  on public.member_module_access;

create policy member_module_access_owner_or_admin_read
  on public.member_module_access
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or has_role((select auth.uid()), 'admin'::app_role)
  );

drop policy if exists owner_commission_settings_admin_select
  on public.owner_commission_settings;

create policy owner_commission_settings_admin_select
  on public.owner_commission_settings
  for select
  to authenticated
  using (has_role((select auth.uid()), 'admin'::app_role));
