-- Pin the owner-admin trigger function to an empty search_path.
-- All referenced objects are already schema-qualified in the function body.
alter function public.assign_owner_admin() set search_path = '';
