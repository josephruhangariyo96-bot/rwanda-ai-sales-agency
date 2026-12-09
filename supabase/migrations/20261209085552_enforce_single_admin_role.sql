-- Enforce one and only one admin role at the database layer.
-- The migration intentionally fails closed if multiple admins already exist;
-- it never deletes or silently demotes an account.
do $$
begin
  if (
    select count(*)
    from public.user_roles
    where role = 'admin'::public.app_role
  ) > 1 then
    raise exception
      'Cannot enforce single-admin invariant: multiple admin role rows exist. Review them manually first.';
  end if;
end
$$;

create unique index if not exists user_roles_single_admin_role_idx
  on public.user_roles (role)
  where role = 'admin'::public.app_role;
